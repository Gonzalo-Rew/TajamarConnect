import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthScreen } from './components/AuthScreen';

function AuthenticatedHome() {
  const { user, logout } = useAuth();

  return (
    <main className="min-h-screen bg-[#0B1120] text-slate-100 px-6 py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-indigo-400">Sesión iniciada</p>
            <h1 className="font-display text-2xl font-bold text-slate-50">
              Hola, {user?.nombre ?? 'estudiante'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="px-3.5 py-2 text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg hover:bg-rose-500/20 transition-colors cursor-pointer"
          >
            Cerrar sesión
          </button>
        </div>
        <p className="text-sm text-slate-400">
          El shell principal y la gestión de eventos se añaden en las siguientes features.
        </p>
      </div>
    </main>
  );
}

function AppContent() {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-300 flex items-center justify-center">
        <p className="font-display text-sm">Restaurando sesión...</p>
      </div>
    );
  }

  return status === 'authenticated' ? <AuthenticatedHome /> : <AuthScreen />;
}

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
