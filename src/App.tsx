import { useCallback, useState } from 'react';
import { apiRequest, setAuthToken } from './lib/api';
import type { UserPublic, WorkspaceBootstrap } from './types';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { WorkspaceShell } from './components/WorkspaceShell';
import { SkeletonTable, ToastBanner } from './components/ui';

type Screen =
  | { view: 'landing' }
  | { view: 'auth'; mode: 'login' | 'register' | 'demo' }
  | { view: 'loading' }
  | { view: 'workspace' };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ view: 'landing' });
  const [workspace, setWorkspace] = useState<WorkspaceBootstrap | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  const handleAuthenticated = useCallback(async (_user: UserPublic) => {
    setScreen({ view: 'loading' });
    try {
      const boot = await apiRequest<WorkspaceBootstrap>('/api/workspace');
      setWorkspace(boot);
      setScreen({ view: 'workspace' });
      notify('success', `Signed in as ${boot.user.name}.`);
    } catch (err) {
      setAuthToken(null);
      setScreen({ view: 'auth', mode: 'demo' });
      notify('error', err instanceof Error ? err.message : 'Unable to load workspace.');
    }
  }, [notify]);

  const handleUpdate = useCallback((patch: Partial<WorkspaceBootstrap>) => {
    setWorkspace((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // session already invalid
    }
    setAuthToken(null);
    setWorkspace(null);
    setScreen({ view: 'landing' });
    notify('success', 'Signed out cleanly.');
  }, [notify]);

  return (
    <>
      {screen.view === 'landing' && (
        <LandingPage onEnterAuth={(mode) => setScreen({ view: 'auth', mode })} />
      )}

      {screen.view === 'auth' && (
        <AuthView
          initialMode={screen.mode}
          onBack={() => setScreen({ view: 'landing' })}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {screen.view === 'loading' && (
        <div className="min-h-screen bg-[#f3ede3] p-8 max-w-5xl mx-auto flex flex-col justify-center gap-4">
          <p className="title-2 text-[#45343e]">Opening RestaurantOS workspace...</p>
          <SkeletonTable rows={6} />
        </div>
      )}

      {screen.view === 'workspace' && workspace && (
        <WorkspaceShell
          data={workspace}
          onUpdate={handleUpdate}
          onLogout={handleLogout}
          notify={notify}
        />
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
