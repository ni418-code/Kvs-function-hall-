import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Database,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Settings,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  fetchAdminAllData,
  fetchPublicVenueData,
  initializeDefaultContent,
  type AdminAllData,
} from '../lib/firestoreService';
import { DEFAULT_FACILITIES } from '../lib/defaults';
import { AdminAuthGate } from '../components/admin/AdminAuthGate';
import { AdminImageManager, AdminVideoManager } from '../components/admin/AdminMediaManager';
import { AdminBookingsManager } from '../components/admin/AdminBookingsManager';
import {
  AdminContentEditor,
  AdminFacilitiesManager,
  AdminSettingsEditor,
  AdminThemeEditor,
} from '../components/admin/AdminContentManager';
import { SafeImage } from '../components/SafeImage';

type AdminTab =
  | 'dashboard'
  | 'bookings'
  | 'images'
  | 'videos'
  | 'content'
  | 'facilities'
  | 'settings'
  | 'theme'
  | 'security';

interface AdminPortalProps {
  onBackToSite: () => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ onBackToSite }) => {
  // Server-verified opaque bearer token kept strictly in React memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string>('admin');
  const [mustChangePassword, setMustChangePassword] = useState(false);

  // Firebase Google Auth state for Firestore owner rules
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [data, setData] = useState<AdminAllData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [firestoreError, setFirestoreError] = useState('');
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  // Security password change state
  const [currPw, setCurrPw] = useState('');
  const [nextPw, setNextPw] = useState('');
  const [nextRecovery, setNextRecovery] = useState('');

  const showToast = useCallback((msg: string, isError?: boolean) => {
    setToast({ msg, isError });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadPublicPreviewData = useCallback(async () => {
    try {
      const pub = await fetchPublicVenueData();
      setData((prev) => ({
        config: pub.config,
        isInitialized: pub.isInitialized,
        facilities: pub.isInitialized ? pub.facilities : DEFAULT_FACILITIES,
        occasions: pub.occasions,
        gallery: pub.gallery,
        videos: pub.videos,
        testimonials: pub.testimonials,
        availability: pub.availability,
        bookedSlots: pub.bookedSlots,
        bookings: prev?.bookings || [],
      }));
    } catch {
      // ignore fallback errors
    }
  }, []);

  const refreshData = useCallback(async () => {
    if (!auth.currentUser) {
      await loadPublicPreviewData();
      return;
    }
    setLoadingData(true);
    setFirestoreError('');
    try {
      const res = await fetchAdminAllData();
      setData({
        ...res,
        facilities: res.isInitialized || res.facilities.length > 0 ? res.facilities : DEFAULT_FACILITIES,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setFirestoreError(
        message.includes('Missing or insufficient permissions')
          ? 'Signed-in Google account is not authorized as the venue owner. Please sign in with the owner email.'
          : 'Could not load database records. Please verify your Firebase connection.',
      );
      await loadPublicPreviewData();
    } finally {
      setLoadingData(false);
    }
  }, [loadPublicPreviewData]);

  useEffect(() => {
    if (!adminToken || mustChangePassword) return;
    if (authReady && firebaseUser) {
      refreshData();
    } else {
      loadPublicPreviewData();
    }
  }, [adminToken, mustChangePassword, authReady, firebaseUser, refreshData, loadPublicPreviewData]);

  const handleGoogleConnect = async () => {
    setFirestoreError('');
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Database owner account connected.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (!msg.includes('popup-closed')) {
        setFirestoreError(msg);
      }
    }
  };

  const handleInitializeDatabase = async () => {
    setLoadingData(true);
    try {
      await initializeDefaultContent();
      showToast('Default KVS Function Hall content saved to database.');
      await refreshData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Initialization failed.', true);
    } finally {
      setLoadingData(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    await signOut(auth).catch(() => {});
    setAdminToken(null);
    setMustChangePassword(false);
    setData(null);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          currentPassword: currPw,
          newPassword: nextPw,
          recoveryCode: nextRecovery.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Could not update password.', true);
        return;
      }
      setCurrPw('');
      setNextPw('');
      setNextRecovery('');
      showToast('Admin password updated successfully.');
    } catch {
      showToast('Network error updating password.', true);
    }
  };

  const stats = useMemo(() => {
    const bookings = data?.bookings || [];
    const pending = bookings.filter((b) => b.status === 'pending').length;
    const confirmed = bookings.filter((b) => b.status === 'confirmed').length;
    const rejected = bookings.filter((b) => b.status === 'rejected').length;
    const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
    return {
      total: bookings.length,
      pending,
      confirmed,
      cancelled: cancelled + rejected,
      images: data?.gallery.length || 0,
      videos: data?.videos.length || 0,
      donutData: [
        { name: 'Pending', value: pending, color: '#D4A843' },
        { name: 'Confirmed', value: confirmed, color: '#39B277' },
        { name: 'Cancelled', value: cancelled + rejected, color: '#D95B5B' },
      ].filter((d) => d.value > 0),
    };
  }, [data]);

  const monthlyChartData = useMemo(() => {
    const buckets = new Map<string, { month: string; enquiries: number; confirmed: number }>();
    for (const b of data?.bookings || []) {
      const key = (b.eventDate || '').slice(0, 7) || 'Other';
      const entry = buckets.get(key) || { month: key, enquiries: 0, confirmed: 0 };
      entry.enquiries += 1;
      if (b.status === 'confirmed') entry.confirmed += 1;
      buckets.set(key, entry);
    }
    return Array.from(buckets.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [data]);

  // Require server-authenticated session first
  if (!adminToken || mustChangePassword) {
    return (
      <AdminAuthGate
        onAuthenticated={(token, username, mustChange) => {
          setAdminToken(token);
          setAdminUsername(username);
          setMustChangePassword(mustChange);
        }}
        onBackToSite={onBackToSite}
        mustChangeMode={
          adminToken && mustChangePassword ? { token: adminToken, username: adminUsername } : null
        }
        onPasswordChanged={() => setMustChangePassword(false)}
      />
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck2 },
    { id: 'images', label: 'Images', icon: ImageIcon },
    { id: 'videos', label: 'Videos', icon: Film },
    { id: 'content', label: 'Content', icon: FileText },
    { id: 'facilities', label: 'Facilities & Events', icon: Sparkles },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'theme', label: 'Theme', icon: Palette },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  const firestoreConnected = Boolean(firebaseUser && data && !firestoreError);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#0D0F14] text-[#F1EFEA] flex">
      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-60 shrink-0 bg-[#11141C] border-r border-[#232836] flex flex-col justify-between transition-transform duration-200 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="h-16 px-5 border-b border-[#232836] flex items-center justify-between">
            <span className="font-display text-xl font-semibold text-[#E5C57B] whitespace-nowrap">
              KVS Admin
            </span>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden text-[#8E95A5] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C9A24B]/15 text-[#E5C57B] border border-[#C9A24B]/30'
                      : 'text-[#A3A8B5] hover:text-[#F1EFEA] hover:bg-white/[0.03] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#232836] space-y-2">
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#C7CCD8] hover:text-[#E5C57B] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Live Website
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#F88A8A] hover:bg-[#3A161A]/50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col overflow-x-hidden">
        <header className="h-16 bg-[#11141C]/90 border-b border-[#232836] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 backdrop-blur-sm min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden text-[#C7CCD8] cursor-pointer shrink-0"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#F6EFE2] capitalize truncate">
              {tab === 'facilities' ? 'Facilities & Events' : tab}
            </h1>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#A3A8B5] min-w-0 shrink-0">
            <span className="hidden sm:inline truncate max-w-[160px]">
              Signed in as {adminUsername}
            </span>
            {firebaseUser && (
              <span className="hidden md:inline text-[#5ED393] font-mono-tabular truncate max-w-[200px]">
                {firebaseUser.email}
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-6xl mx-auto space-y-6 min-w-0">
          {/* Database Connection Banner (required for Firestore owner writes) */}
          {!firebaseUser ? (
            <div className="bg-[#161B26] border border-[#C9A24B]/40 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 min-w-0">
              <div className="flex items-start gap-3 min-w-0">
                <Database className="w-5 h-5 text-[#E5C57B] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#F6EFE2]">
                    Viewing Live Website Information — Connect Google to Save Changes
                  </h2>
                  <p className="text-xs text-[#A3A8B5] mt-1 leading-relaxed">
                    All public website content, photos, occasions, facilities, settings, and theme details are shown below. Connect the authorized owner Google account to edit and save permanently or view private customer booking enquiries.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleGoogleConnect}
                className="self-start md:self-auto px-5 py-2.5 text-xs font-semibold gold-button whitespace-nowrap shrink-0 cursor-pointer"
              >
                Connect Google Account
              </button>
            </div>
          ) : firestoreError ? (
            <div className="bg-[#3A161A] border border-[#732A32] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#F8B4B4]">
              <span className="min-w-0">{firestoreError}</span>
              <button
                type="button"
                onClick={handleGoogleConnect}
                className="self-start sm:self-auto px-4 py-2 border border-[#F8B4B4]/40 text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Switch Account
              </button>
            </div>
          ) : null}

          {firebaseUser && data && !data.isInitialized && (
            <div className="bg-[#161B26] border border-[#39B277]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#F6EFE2]">
                  Initialize Default Website Content in Firestore
                </h2>
                <p className="text-xs text-[#A3A8B5] mt-1">
                  Save the default KVS Function Hall headings, occasions, editable facilities (unconfirmed until verified), and initial venue gallery to your cloud database.
                </p>
              </div>
              <button
                type="button"
                onClick={handleInitializeDatabase}
                disabled={loadingData}
                className="px-5 py-2.5 text-xs font-semibold bg-[#39B277] text-[#0D0F14] hover:bg-[#49C98A] whitespace-nowrap cursor-pointer"
              >
                {loadingData ? 'Initializing…' : 'Initialize Content'}
              </button>
            </div>
          )}

          {/* Tab Views */}
          {tab === 'dashboard' && (
            <div className="space-y-6">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                {[
                  { label: 'Total Enquiries', value: stats.total, accent: 'text-[#E5C57B]' },
                  { label: 'Pending', value: stats.pending, accent: 'text-[#F5C563]' },
                  { label: 'Confirmed', value: stats.confirmed, accent: 'text-[#5ED393]' },
                  { label: 'Cancelled', value: stats.cancelled, accent: 'text-[#F88A8A]' },
                  { label: 'Gallery Images', value: stats.images, accent: 'text-[#F1EFEA]' },
                  { label: 'Videos', value: stats.videos, accent: 'text-[#F1EFEA]' },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-[#14171F] border border-[#262B38] p-5">
                    <p className="text-xs text-[#8E95A5]">{kpi.label}</p>
                    <p className={`mt-2 text-3xl font-semibold font-mono-tabular ${kpi.accent}`}>
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 bg-[#14171F] border border-[#262B38] p-6">
                  <h2 className="font-display text-xl font-semibold text-[#F6EFE2] mb-4">
                    Bookings Overview
                  </h2>
                  {monthlyChartData.length === 0 ? (
                    <div className="h-60 flex items-center justify-center text-xs text-[#8E95A5]">
                      Booking charts will populate automatically once customer enquiries are submitted.
                    </div>
                  ) : (
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={monthlyChartData}>
                          <XAxis dataKey="month" stroke="#8E95A5" fontSize={12} />
                          <YAxis allowDecimals={false} stroke="#8E95A5" fontSize={12} />
                          <Tooltip
                            contentStyle={{
                              background: '#11141C',
                              border: '1px solid #2B3140',
                              fontSize: '12px',
                              color: '#F1EFEA',
                            }}
                          />
                          <Bar dataKey="enquiries" name="Enquiries" fill="#C9A24B" radius={[2, 2, 0, 0]} />
                          <Bar dataKey="confirmed" name="Confirmed" fill="#39B277" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-4 bg-[#14171F] border border-[#262B38] p-6">
                  <h2 className="font-display text-xl font-semibold text-[#F6EFE2] mb-4">
                    Status Snapshot
                  </h2>
                  {stats.donutData.length === 0 ? (
                    <div className="h-60 flex items-center justify-center text-xs text-[#8E95A5]">
                      No enquiries yet.
                    </div>
                  ) : (
                    <div className="h-60 flex flex-col items-center">
                      <ResponsiveContainer width="100%" height="80%">
                        <PieChart>
                          <Pie
                            data={stats.donutData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={52}
                            outerRadius={76}
                            paddingAngle={3}
                          >
                            {stats.donutData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              background: '#11141C',
                              border: '1px solid #2B3140',
                              fontSize: '12px',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="flex flex-wrap justify-center gap-4 text-xs text-[#C7CCD8]">
                        {stats.donutData.map((d) => (
                          <span key={d.name} className="font-mono-tabular">
                            {d.name}: {d.value}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Live Website Information Summary */}
              {data && (
                <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-xl font-semibold text-[#F6EFE2]">
                      Live Website Snapshot
                    </h2>
                    <div className="flex flex-wrap gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setTab('content')}
                        className="text-[#E5C57B] hover:underline cursor-pointer"
                      >
                        Edit Content
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('settings')}
                        className="text-[#E5C57B] hover:underline cursor-pointer"
                      >
                        Edit Contact Settings
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                    <div className="bg-[#0D0F14] border border-[#262B38] p-4">
                      <span className="text-[#8E95A5] block mb-1">Brand & Hero Heading</span>
                      <p className="text-[#F1EFEA] font-semibold">{data.config.brandName}</p>
                      <p className="text-[#C7CCD8] mt-1">{data.config.heroHeading}</p>
                    </div>
                    <div className="bg-[#0D0F14] border border-[#262B38] p-4">
                      <span className="text-[#8E95A5] block mb-1">Phone & WhatsApp</span>
                      <p className="text-[#F1EFEA] font-mono-tabular">+91 {data.config.phone}</p>
                      <p className="text-[#C7CCD8] font-mono-tabular mt-1">WA: {data.config.whatsapp}</p>
                    </div>
                    <div className="bg-[#0D0F14] border border-[#262B38] p-4">
                      <span className="text-[#8E95A5] block mb-1">Google Maps Location</span>
                      <a
                        href={data.config.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#E5C57B] hover:underline break-all"
                      >
                        {data.config.mapsUrl}
                      </a>
                    </div>
                    <div className="bg-[#0D0F14] border border-[#262B38] p-4">
                      <span className="text-[#8E95A5] block mb-1">Occasions & Facilities</span>
                      <p className="text-[#F1EFEA]">
                        {data.occasions.filter((o) => o.enabled).length} visible occasions ·{' '}
                        {data.facilities.filter((f) => f.confirmed).length} confirmed / {data.facilities.length} total facilities
                      </p>
                    </div>
                    <div className="bg-[#0D0F14] border border-[#262B38] p-4">
                      <span className="text-[#8E95A5] block mb-1">Theme & Display Font</span>
                      <p className="text-[#F1EFEA]">{data.config.theme.displayFont}</p>
                      <div className="flex items-center gap-2 mt-2">
                        {[
                          data.config.theme.primaryGold,
                          data.config.theme.deepMaroon,
                          data.config.theme.ivoryBg,
                          data.config.theme.champagneSurface,
                        ].map((hex, i) => (
                          <span
                            key={`${hex}-${i}`}
                            title={hex}
                            className="w-5 h-5 border border-white/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="bg-[#0D0F14] border border-[#262B38] p-4">
                      <span className="text-[#8E95A5] block mb-1">Testimonials & Availability</span>
                      <p className="text-[#F1EFEA]">
                        {data.testimonials.length} published testimonials · {data.availability.length} configured date slots
                      </p>
                    </div>
                  </div>

                  {data.gallery.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs text-[#8E95A5]">
                          Live Gallery Photos ({data.gallery.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setTab('images')}
                          className="text-xs text-[#E5C57B] hover:underline cursor-pointer"
                        >
                          Manage Images
                        </button>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                        {data.gallery.slice(0, 6).map((item) => (
                          <div key={item.id} className="aspect-[4/3] overflow-hidden border border-[#262B38] bg-[#0D0F14]">
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.title}
                              fallbackTitle={item.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Recent Enquiries */}
              <div className="bg-[#14171F] border border-[#262B38] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-xl font-semibold text-[#F6EFE2]">
                    Recent Enquiries
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('bookings')}
                    className="text-xs text-[#E5C57B] hover:underline cursor-pointer"
                  >
                    Manage All Bookings
                  </button>
                </div>
                {(data?.bookings || []).length === 0 ? (
                  <p className="text-xs text-[#8E95A5] py-6 text-center">
                    {firestoreConnected
                      ? 'No customer booking enquiries have been received yet.'
                      : 'Connect the owner Google Account above to view private customer booking enquiries.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[600px]">
                      <thead>
                        <tr className="border-b border-[#262B38] text-xs text-[#8E95A5]">
                          <th className="py-2.5 pr-4 font-medium">ID</th>
                          <th className="py-2.5 pr-4 font-medium">Customer</th>
                          <th className="py-2.5 pr-4 font-medium">Event</th>
                          <th className="py-2.5 pr-4 font-medium">Date</th>
                          <th className="py-2.5 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="text-sm divide-y divide-[#1E222D]">
                        {(data?.bookings || []).slice(0, 6).map((b) => (
                          <tr key={b.id}>
                            <td className="py-3 pr-4 font-mono-tabular text-xs text-[#E5C57B]">{b.enquiryId}</td>
                            <td className="py-3 pr-4 text-[#F1EFEA]">{b.customerName}</td>
                            <td className="py-3 pr-4 text-xs text-[#A3A8B5]">{b.eventType}</td>
                            <td className="py-3 pr-4 font-mono-tabular text-xs text-[#C7CCD8]">{b.eventDate}</td>
                            <td className="py-3 text-xs capitalize text-[#C7CCD8]">{b.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {!data && tab !== 'dashboard' && tab !== 'security' && (
            <div className="bg-[#14171F] border border-[#262B38] p-10 text-center text-sm text-[#8E95A5]">
              Loading website information…
            </div>
          )}

          {tab === 'bookings' && data && (
            <AdminBookingsManager
              bookings={data.bookings}
              bookedSlots={data.bookedSlots}
              availability={data.availability}
              firestoreReady={firestoreConnected}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {tab === 'images' && data && (
            <AdminImageManager
              items={data.gallery}
              token={adminToken}
              firestoreReady={firestoreConnected}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {tab === 'videos' && data && (
            <AdminVideoManager
              items={data.videos}
              token={adminToken}
              firestoreReady={firestoreConnected}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {tab === 'content' && data && (
            <AdminContentEditor
              config={data.config}
              token={adminToken}
              firestoreReady={firestoreConnected}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {tab === 'facilities' && data && (
            <AdminFacilitiesManager
              facilities={data.facilities}
              occasions={data.occasions}
              testimonials={data.testimonials}
              firestoreReady={firestoreConnected}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {tab === 'settings' && data && (
            <AdminSettingsEditor
              config={data.config}
              token={adminToken}
              firestoreReady={firestoreConnected}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {tab === 'theme' && data && (
            <AdminThemeEditor
              config={data.config}
              token={adminToken}
              firestoreReady={firestoreConnected}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {tab === 'security' && (
            <div className="max-w-lg bg-[#14171F] border border-[#262B38] p-6 space-y-5">
              <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
                Change Admin Password
              </h2>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div>
                  <label className="block text-xs text-[#C7CCD8] mb-1">Current Password</label>
                  <input
                    type="password"
                    required
                    value={currPw}
                    onChange={(e) => setCurrPw(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C7CCD8] mb-1">New Password (8+ chars, letters & numbers)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={nextPw}
                    onChange={(e) => setNextPw(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C7CCD8] mb-1">New Recovery Code (optional, 6+ chars)</label>
                  <input
                    type="text"
                    value={nextRecovery}
                    onChange={(e) => setNextRecovery(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 text-xs font-semibold gold-button cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-5 py-3 text-xs font-medium border shadow-lg animate-kvs-up ${
            toast.isError
              ? 'bg-[#3A161A] border-[#732A32] text-[#F8B4B4]'
              : 'bg-[#102E21] border-[#1E6041] text-[#8CE2B5]'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
};
