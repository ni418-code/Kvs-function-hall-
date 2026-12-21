import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const DATA_DIR = path.resolve(__dirname, 'data');
const AUTH_FILE = path.resolve(DATA_DIR, 'admin_auth.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

interface AdminAuthRecord {
  username: string;
  salt: string;
  passwordHash: string;
  recoverySalt: string;
  recoveryHash: string;
  mustChangePassword: boolean;
  envOverrideApplied?: boolean;
  updatedAt: string;
}

interface SessionRecord {
  username: string;
  expiresAt: number;
}

const sessions = new Map<string, SessionRecord>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;

function hashSecret(value: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifySecret(value: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(value, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function readAuthRecord(): AdminAuthRecord | null {
  try {
    if (!fs.existsSync(AUTH_FILE)) return null;
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as AdminAuthRecord;
    if (!parsed || !parsed.username || !parsed.salt || !parsed.passwordHash) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeAuthRecord(record: AdminAuthRecord): void {
  const tempPath = `${AUTH_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tempPath, AUTH_FILE);
}

function hasEnvPassword(): boolean {
  return typeof process.env.ADMIN_INITIAL_PASSWORD === 'string' && process.env.ADMIN_INITIAL_PASSWORD.trim().length > 0;
}

function getEnvUsername(): string {
  const envUser = process.env.ADMIN_USERNAME;
  return typeof envUser === 'string' && envUser.trim().length > 0 ? envUser.trim() : 'admin';
}

function hasEnvResetCode(): boolean {
  return typeof process.env.ADMIN_RESET_CODE === 'string' && process.env.ADMIN_RESET_CODE.trim().length >= 6;
}

function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be under 128 characters.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include both letters and numbers.';
  }
  return null;
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [token, rec] of sessions.entries()) {
    if (rec.expiresAt <= now) {
      sessions.delete(token);
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 32 && token.length <= 128 ? token : null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  pruneExpiredSessions();
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    res.status(401).json({ error: 'Admin session expired. Please sign in again.' });
    return;
  }
  (req as Request & { adminUser?: string; sessionToken?: string }).adminUser = session.username;
  (req as Request & { adminUser?: string; sessionToken?: string }).sessionToken = token;
  next();
}

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.length > 0) {
    return xff.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    return true;
  }
  return entry.count < MAX_LOGIN_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

// Validate magic bytes for uploaded media files
function detectAllowedMediaExtension(buffer: Buffer): { ext: string; mime: string; kind: 'image' | 'video' } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg', kind: 'image' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png', kind: 'image' };
  }
  // GIF: GIF87a or GIF89a
  if (
    buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) && buffer[5] === 0x61
  ) {
    return { ext: '.gif', mime: 'image/gif', kind: 'image' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp', kind: 'image' };
  }
  // MP4 / MOV ISO BMFF: ....ftyp
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { ext: '.mp4', mime: 'video/mp4', kind: 'video' };
  }
  // WebM / Matroska: 1A 45 DF A3
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return { ext: '.webm', mime: 'video/webm', kind: 'video' };
  }
  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB max (checked per kind below)
    files: 1,
  },
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '1mb' }));

// Static uploads serving with nosniff and safe headers
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    index: false,
    dotfiles: 'deny',
    maxAge: '7d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    },
  }),
);

// ---- SEO Routes ----
app.get('/robots.txt', (req, res) => {
  const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${origin.replace(/\/$/, '')}/sitemap.xml\n`,
  );
});

app.get('/sitemap.xml', (req, res) => {
  const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const lastmod = new Date().toISOString().split('T')[0];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
});

// ---- Admin Authentication Endpoints ----
app.get('/api/admin/status', (_req, res) => {
  const record = readAuthRecord();
  const envConfigured = hasEnvPassword();
  const needsSetup = !envConfigured && !record;
  res.json({
    needsSetup,
    hasEnvCredentials: envConfigured,
    hasRecoveryConfigured: hasEnvResetCode() || Boolean(record?.recoveryHash),
    usernameHint: record?.username || (envConfigured ? getEnvUsername() : 'admin'),
  });
});

app.post('/api/admin/setup', (req, res) => {
  if (hasEnvPassword() || readAuthRecord()) {
    res.status(409).json({ error: 'Admin account is already configured.' });
    return;
  }

  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const recoveryCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode.trim() : '';

  if (username.length < 3 || username.length > 40 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
    res.status(400).json({ error: 'Username must be 3–40 characters (letters, numbers, dot, underscore, hyphen).' });
    return;
  }
  const pwError = validatePasswordStrength(password);
  if (pwError) {
    res.status(400).json({ error: pwError });
    return;
  }
  if (recoveryCode.length < 6 || recoveryCode.length > 64) {
    res.status(400).json({ error: 'Recovery code must be at least 6 characters for future password resets.' });
    return;
  }

  const pwHashed = hashSecret(password);
  const recoveryHashed = hashSecret(recoveryCode);

  writeAuthRecord({
    username,
    salt: pwHashed.salt,
    passwordHash: pwHashed.hash,
    recoverySalt: recoveryHashed.salt,
    recoveryHash: recoveryHashed.hash,
    mustChangePassword: false,
    updatedAt: new Date().toISOString(),
  });

  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { username, expiresAt: Date.now() + SESSION_TTL_MS });

  res.status(201).json({
    token,
    username,
    mustChangePassword: false,
  });
});

app.post('/api/admin/login', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait 15 minutes and try again.' });
    return;
  }

  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!username || !password) {
    res.status(400).json({ error: 'Please enter both username and password.' });
    return;
  }

  const record = readAuthRecord();
  const envPass = hasEnvPassword() ? (process.env.ADMIN_INITIAL_PASSWORD as string) : null;
  const envUser = getEnvUsername();

  let authenticated = false;
  let mustChangePassword = false;
  let activeUsername = username;

  if (envPass) {
    if (safeEqualString(username.toLowerCase(), envUser.toLowerCase()) && safeEqualString(password, envPass)) {
      authenticated = true;
      activeUsername = envUser;
      mustChangePassword = !record?.envOverrideApplied;
    } else if (record && record.envOverrideApplied) {
      if (
        safeEqualString(username.toLowerCase(), record.username.toLowerCase()) &&
        verifySecret(password, record.salt, record.passwordHash)
      ) {
        authenticated = true;
        activeUsername = record.username;
        mustChangePassword = record.mustChangePassword;
      }
    }
  } else if (record) {
    if (
      safeEqualString(username.toLowerCase(), record.username.toLowerCase()) &&
      verifySecret(password, record.salt, record.passwordHash)
    ) {
      authenticated = true;
      activeUsername = record.username;
      mustChangePassword = record.mustChangePassword;
    }
  } else {
    res.status(400).json({ error: 'Admin account has not been initialized yet. Complete first-run setup.' });
    return;
  }

  if (!authenticated) {
    recordFailedAttempt(ip);
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  clearFailedAttempts(ip);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { username: activeUsername, expiresAt: Date.now() + SESSION_TTL_MS });

  res.json({
    token,
    username: activeUsername,
    mustChangePassword,
  });
});

app.get('/api/admin/session', requireAdmin, (req, res) => {
  const adminUser = (req as Request & { adminUser?: string }).adminUser || 'admin';
  const record = readAuthRecord();
  res.json({
    authenticated: true,
    username: adminUser,
    mustChangePassword: Boolean(record?.mustChangePassword) || (hasEnvPassword() && !record?.envOverrideApplied),
  });
});

app.post('/api/admin/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    sessions.delete(token);
  }
  res.json({ ok: true });
});

app.post('/api/admin/change-password', requireAdmin, (req, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const newRecoveryCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode.trim() : '';
  const adminUser = (req as Request & { adminUser?: string }).adminUser || 'admin';

  const pwError = validatePasswordStrength(newPassword);
  if (pwError) {
    res.status(400).json({ error: pwError });
    return;
  }

  const record = readAuthRecord();
  const envPass = hasEnvPassword() ? (process.env.ADMIN_INITIAL_PASSWORD as string) : null;

  let currentValid = false;
  if (record && verifySecret(currentPassword, record.salt, record.passwordHash)) {
    currentValid = true;
  } else if (envPass && safeEqualString(currentPassword, envPass)) {
    currentValid = true;
  }

  if (!currentValid) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const nextPw = hashSecret(newPassword);
  let recoverySalt = record?.recoverySalt || '';
  let recoveryHash = record?.recoveryHash || '';

  if (newRecoveryCode.length >= 6) {
    const nextRec = hashSecret(newRecoveryCode);
    recoverySalt = nextRec.salt;
    recoveryHash = nextRec.hash;
  } else if (!recoveryHash && hasEnvResetCode()) {
    const envRec = hashSecret(process.env.ADMIN_RESET_CODE as string);
    recoverySalt = envRec.salt;
    recoveryHash = envRec.hash;
  }

  writeAuthRecord({
    username: adminUser,
    salt: nextPw.salt,
    passwordHash: nextPw.hash,
    recoverySalt,
    recoveryHash,
    mustChangePassword: false,
    envOverrideApplied: true,
    updatedAt: new Date().toISOString(),
  });

  res.json({ ok: true, mustChangePassword: false });
});

app.post('/api/admin/reset-password', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
    return;
  }

  const recoveryCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!recoveryCode) {
    res.status(400).json({ error: 'Please provide your recovery code.' });
    return;
  }
  const pwError = validatePasswordStrength(newPassword);
  if (pwError) {
    res.status(400).json({ error: pwError });
    return;
  }

  const record = readAuthRecord();
  const envReset = hasEnvResetCode() ? (process.env.ADMIN_RESET_CODE as string) : null;

  let codeValid = false;
  if (envReset && safeEqualString(recoveryCode, envReset)) {
    codeValid = true;
  } else if (record?.recoverySalt && record?.recoveryHash) {
    codeValid = verifySecret(recoveryCode, record.recoverySalt, record.recoveryHash);
  }

  if (!codeValid) {
    recordFailedAttempt(ip);
    res.status(401).json({ error: 'Invalid recovery code.' });
    return;
  }

  clearFailedAttempts(ip);
  const nextPw = hashSecret(newPassword);
  const username = record?.username || getEnvUsername();

  writeAuthRecord({
    username,
    salt: nextPw.salt,
    passwordHash: nextPw.hash,
    recoverySalt: record?.recoverySalt || '',
    recoveryHash: record?.recoveryHash || '',
    mustChangePassword: false,
    envOverrideApplied: true,
    updatedAt: new Date().toISOString(),
  });

  sessions.clear();
  res.json({ ok: true, message: 'Password updated. Please sign in with your new password.' });
});

// ---- Authenticated Media Upload & Delete ----
app.post('/api/upload', requireAdmin, (req, res, next) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'File exceeds the 50 MB maximum upload limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    if (err) {
      res.status(400).json({ error: 'Unable to process uploaded file.' });
      return;
    }
    next();
  });
}, (req, res) => {
  const file = req.file;
  if (!file || !file.buffer) {
    res.status(400).json({ error: 'No file received.' });
    return;
  }

  const detected = detectAllowedMediaExtension(file.buffer);
  if (!detected) {
    res.status(400).json({ error: 'Unsupported file format. Upload JPG, PNG, WEBP, GIF, MP4, or WEBM.' });
    return;
  }

  if (detected.kind === 'image' && file.size > 10 * 1024 * 1024) {
    res.status(413).json({ error: 'Images must be 10 MB or smaller.' });
    return;
  }
  if (detected.kind === 'video' && file.size > 50 * 1024 * 1024) {
    res.status(413).json({ error: 'Videos must be 50 MB or smaller.' });
    return;
  }

  const filename = `${crypto.randomUUID()}${detected.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);

  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }

  fs.writeFileSync(targetPath, file.buffer);

  res.status(201).json({
    url: `/uploads/${filename}`,
    filename,
    kind: detected.kind,
    mimeType: detected.mime,
    size: file.size,
  });
});

app.delete('/api/upload/:filename', requireAdmin, (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-f0-9-]{36}\.(jpg|png|gif|webp|mp4|webm)$/.test(filename)) {
    res.status(400).json({ error: 'Invalid file identifier.' });
    return;
  }
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid file path.' });
    return;
  }
  if (fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }
  res.json({ ok: true });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ---- Vite Dev / Static Production Serving ----
async function startServer(): Promise<void> {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const publicDir = path.resolve(__dirname, 'public');
    if (fs.existsSync(publicDir)) {
      app.use(express.static(publicDir));
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KVS Function Hall server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
