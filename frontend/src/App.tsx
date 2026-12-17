import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthScreen } from './components/AuthScreen';
import { TopNav } from './components/TopNav';
import { EventosView } from './components/EventosView';
import { ViajesView } from './components/ViajesView';
import { PerfilView } from './components/PerfilView';
import { ActividadView } from './components/ActividadView';
import type { MainTab } from './types/ui';

import type { NotificacionDto } from './api/generated/models';

function AuthenticatedApp() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<MainTab>('eventos');

  const [target, setTarget] = useState<NotificacionDto>();
  const [navigation, setNavigation] = useState(0);
  const [revision, setRevision] = useState(0);
  function navigate(tab: MainTab, item?: NotificacionDto) {
    setTarget(item);
    if (item) setNavigation(value => value + 1);
    setActiveTab(tab);
  }
  if (!user) return null;

  return (
    <div className="workspace min-h-screen text-slate-100">
      <a className="skip" href="#contenido">Saltar al contenido</a>
      <TopNav
        activeTab={activeTab}
        onSelectTab={navigate}
        onResponded={tab => { if (tab === activeTab) setRevision(value => value + 1); }}
        user={user}
        onLogout={() => void logout()}
      />

      <main id="contenido" tabIndex={-1} className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
        {activeTab === 'eventos' && (
          <EventosView key={navigation} initialEventId={target?.idEvento} initialTeamId={target?.idEquipo}
            revision={revision} onNavigateToRides={(_idEvento?: number) => navigate('viajes')} />
        )}
        {activeTab === 'viajes' && <ViajesView key={navigation} initialRideId={target?.idTrayecto} revision={revision} onNavigateToEvents={() => navigate('eventos')} />}
        {activeTab === 'perfil' && <PerfilView />}
        {activeTab === 'actividad' && (
          <ActividadView
            onNavigateToEvents={() => navigate('eventos')}
            onNavigateToRides={() => navigate('viajes')}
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
