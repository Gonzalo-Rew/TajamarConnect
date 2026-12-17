import { Component, lazy, Suspense, type ReactNode, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthScreen } from './components/AuthScreen';
import { TopNav } from './components/TopNav';
const EventosView = lazy(async () => ({ default: (await import('./components/EventosView')).EventosView }));
const ViajesView = lazy(async () => ({ default: (await import('./components/ViajesView')).ViajesView }));
const PerfilView = lazy(async () => ({ default: (await import('./components/PerfilView')).PerfilView }));
const ActividadView = lazy(async () => ({ default: (await import('./components/ActividadView')).ActividadView }));
import type { MainTab } from './types/ui';

import type { NotificacionDto } from './api/generated/models';

type NavigationTarget = Pick<NotificacionDto, 'idEvento' | 'idEquipo' | 'idTrayecto'> & {
  rideEventFilter?: number;
};

function sectionFromPath(): MainTab | null {
  switch (window.location.pathname.replace(/\/$/, '')) {
    case '/viajes': return 'viajes';
    case '/perfil': return 'perfil';
    case '/actividad': return 'actividad';
    case '': case '/eventos': return 'eventos';
    default: return null;
  }
}

function AuthenticatedApp() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState(sectionFromPath);

  const [target, setTarget] = useState<NavigationTarget>();
  const [navigation, setNavigation] = useState(0);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const restore = () => {
      const section = sectionFromPath();
      if (section && location.pathname !== '/' + section) history.replaceState(null, '', '/' + section);
      setActiveTab(section);
      setTarget(undefined);
      setNavigation(value => value + 1);
    };
    if (location.pathname !== '/' + sectionFromPath()) restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  function navigate(tab: MainTab, item?: NavigationTarget) {
    if (location.pathname !== '/' + tab) history.pushState(null, '', '/' + tab);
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
        onResponded={tab => { if (tab === activeTab || activeTab === 'actividad') setRevision(value => value + 1); }}
        user={user}
        onLogout={() => void logout()}
      />

      <main id="contenido" tabIndex={-1} className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
        <Suspense fallback={<p role="status">Cargando sección…</p>}>
          {!activeTab && <Recovery />}
          {activeTab === 'eventos'  && (
            <EventosView key={navigation} initialEventId={target?.idEvento} initialTeamId={target?.idEquipo}
              revision={revision} onNavigateToRides={id => navigate('viajes', { rideEventFilter: id })} />
          )}
          {activeTab === 'viajes' && (
            <ViajesView key={navigation} initialRideId={target?.idTrayecto}
              initialEventFilter={target?.rideEventFilter} revision={revision}
              onNavigateToEvents={() => navigate('eventos')} />
          )}
          {activeTab === 'perfil' && <PerfilView />}
          {activeTab === 'actividad' && (
            <ActividadView
              key={revision}
              enrollment={user.idCursosUsuarios}
              onNavigateToEvents={idEvento => navigate('eventos', idEvento ? { idEvento } : undefined)}
              onNavigateToRides={idTrayecto => navigate('viajes', idTrayecto ? { idTrayecto } : undefined)}
            />
          )}
        </Suspense>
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

function Recovery({ failed = false }: { failed?: boolean }) {
  return (
    <section className="bg-[#0B1120] text-slate-100 p-10 text-center space-y-5" role="alert">
      <h1 className="text-2xl font-bold">{failed ? 'No se pudo mostrar esta sección' : 'Página no encontrada'}</h1>
      {failed && <button className="bg-indigo-600 rounded-lg px-4 py-2 mr-4" onClick={() => location.reload()}>Recargar</button>}
      <a className="underline" href="/eventos">Volver a Eventos</a>
    </section>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? <Recovery failed /> : this.props.children; }
}

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}
