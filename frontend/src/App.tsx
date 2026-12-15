import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthScreen } from './components/AuthScreen';
import { TopNav } from './components/TopNav';
import { EventosView } from './components/EventosView';
import { ViajesView } from './components/ViajesView';
import { PerfilView } from './components/PerfilView';
import { ActividadView } from './components/ActividadView';
import type { MainTab } from './types/ui';

function AuthenticatedApp() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<MainTab>('eventos');

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        onLogout={() => void logout()}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
        {activeTab === 'eventos' && (
          <EventosView onNavigateToRides={(_idEvento?: number) => setActiveTab('viajes')} />
        )}
        {activeTab === 'viajes' && <ViajesView onNavigateToEvents={() => setActiveTab('eventos')} />}
        {activeTab === 'perfil' && <PerfilView />}
        {activeTab === 'actividad' && (
          <ActividadView
            onNavigateToEvents={() => setActiveTab('eventos')}
            onNavigateToRides={() => setActiveTab('viajes')}
          />
        )}
      </main>
    </div>
  );
}

function AppContent() {
  const { status, user } = useAuth();

  if (status === 'loading' || (status === 'authenticated' && !user)) {
    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-300 flex items-center justify-center">
        <p className="font-display text-sm">Restaurando sesión...</p>
      </div>
    );
  }

  return status === 'authenticated' ? <AuthenticatedApp /> : <AuthScreen />;
}

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
