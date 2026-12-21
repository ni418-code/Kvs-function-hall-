import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';

interface AdminAuthGateProps {
  onAuthenticated: (token: string, username: string, mustChangePassword: boolean) => void;
  onBackToSite: () => void;
  mustChangeMode?: { token: string; username: string } | null;
  onPasswordChanged?: () => void;
}

type AuthView = 'loading' | 'setup' | 'login' | 'forgot' | 'force-change';

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  onAuthenticated,
  onBackToSite,
  mustChangeMode,
  onPasswordChanged,
}) => {
  const [view, setView] = useState<AuthView>(mustChangeMode ? 'force-change' : 'loading');
  const [usernameHint, setUsernameHint] = useState('admin');
  const [hasRecovery, setHasRecovery] = useState(false);

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (mustChangeMode) {
      setView('force-change');
      return;
    }
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setUsernameHint(data.usernameHint || 'admin');
        setUsername(data.usernameHint || 'admin');
        setHasRecovery(Boolean(data.hasRecoveryConfigured));
        setView(data.needsSetup ? 'setup' : 'login');
      })
      .catch(() => {
        if (active) {
          setError('Unable to reach the admin authentication server.');
          setView('login');
        }
      });
    return () => {
      active = false;
    };
  }, [mustChangeMode]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, recoveryCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not complete admin setup.');
        return;
      }
      onAuthenticated(data.token, data.username, false);
    } catch {
      setError('Network error during setup. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid credentials.');
        return;
      }
      onAuthenticated(data.token, data.username, Boolean(data.mustChangePassword));
    } catch {
      setError('Network error during sign-in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (password !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recoveryCode, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to reset password.');
        return;
      }
      setNotice('Password reset successfully. Sign in with your new password.');
      setPassword('');
      setConfirmPassword('');
      setRecoveryCode('');
      setView('login');
    } catch {
      setError('Network error during password reset.');
    } finally {
      setBusy(false);
    }
  };

  const handleForceChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mustChangeMode) return;
    setError('');
    if (password !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${mustChangeMode.token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword: password,
          recoveryCode: recoveryCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to update password.');
        return;
      }
      if (onPasswordChanged) onPasswordChanged();
    } catch {
      setError('Network error while updating password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0F14] text-[#F1EFEA] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-2 text-xs text-[#A3A8B5] hover:text-[#E5C57B] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to KVS Function Hall Website
        </button>

        <div className="bg-[#14171F] border border-[#262B38] p-7 sm:p-9">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-[#C9A24B]/15 border border-[#C9A24B]/40 text-[#E5C57B] flex items-center justify-center">
              {view === 'forgot' ? (
                <KeyRound className="w-5 h-5" />
              ) : view === 'setup' || view === 'force-change' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#F6EFE2]">
                {view === 'setup'
                  ? 'First-Run Admin Setup'
                  : view === 'forgot'
                  ? 'Reset Admin Password'
                  : view === 'force-change'
                  ? 'Change Initial Password'
                  : 'Admin Portal Sign In'}
              </h1>
              <p className="text-xs text-[#8E95A5]">KVS Function Hall Management</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 p-3 bg-[#3A161A] border border-[#732A32] text-[#F8B4B4] text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="mb-4 p-3 bg-[#102E21] border border-[#1E6041] text-[#8CE2B5] text-xs">
              {notice}
            </div>
          )}

          {view === 'loading' && (
            <div className="py-10 text-center text-sm text-[#8E95A5]">
              Checking security configuration…
            </div>
          )}

          {view === 'setup' && (
            <form onSubmit={handleSetup} className="space-y-4">
              <p className="text-xs text-[#A3A8B5] leading-relaxed">
                No admin password has been claimed yet. Create your administrator username, password, and a recovery code. Credentials are hashed securely on the server.
              </p>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Admin Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">
                  New Password (8+ chars, letters & numbers)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">
                  Recovery Code (6+ chars, saved securely for resets)
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  placeholder="Keep this somewhere safe"
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 text-sm font-semibold gold-button disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Creating Admin Account…' : 'Set Password & Enter Dashboard'}
              </button>
            </form>
          )}

          {view === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Username</label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={usernameHint}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 text-sm font-semibold gold-button disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Signing in…' : 'Sign In'}
              </button>

              {hasRecovery && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setPassword('');
                    setView('forgot');
                  }}
                  className="w-full text-center text-xs text-[#A3A8B5] hover:text-[#E5C57B] pt-2 cursor-pointer"
                >
                  Forgot password? Reset with recovery code
                </button>
              )}
            </form>
          )}

          {view === 'forgot' && (
            <form onSubmit={handleReset} className="space-y-4">
              <p className="text-xs text-[#A3A8B5] leading-relaxed">
                Enter your recovery code (or configured server reset code) and choose a new strong password.
              </p>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Recovery Code</label>
                <input
                  type="text"
                  required
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 text-sm font-semibold gold-button disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Resetting…' : 'Reset Password'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setView('login');
                }}
                className="w-full text-center text-xs text-[#A3A8B5] hover:text-[#E5C57B] pt-1 cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {view === 'force-change' && (
            <form onSubmit={handleForceChange} className="space-y-4">
              <p className="text-xs text-[#E5C57B] leading-relaxed">
                For security, please replace the initial setup password before accessing the dashboard.
              </p>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Current Initial Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">New Strong Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Recovery Code (Optional, 6+ chars)</label>
                <input
                  type="text"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 text-sm font-semibold gold-button disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Saving…' : 'Update Password & Continue'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
