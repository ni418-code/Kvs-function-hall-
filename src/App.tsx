import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { testConnection } from './lib/firebase';
import { PublicWebsite } from './pages/PublicWebsite';
import { AdminPortal } from './pages/AdminPortal';

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export default function App() {
  const [route, setRoute] = useState<'public' | 'admin'>(() =>
    isAdminPath(window.location.pathname) ? 'admin' : 'public',
  );

  useEffect(() => {
    testConnection();
    const handlePop = () => {
      setRoute(isAdminPath(window.location.pathname) ? 'admin' : 'public');
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigate = (next: 'public' | 'admin') => {
    const targetPath = next === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <ErrorBoundary>
      {route === 'admin' ? (
        <AdminPortal onBackToSite={() => navigate('public')} />
      ) : (
        <PublicWebsite onNavigateAdmin={() => navigate('admin')} />
      )}
    </ErrorBoundary>
  );
}
