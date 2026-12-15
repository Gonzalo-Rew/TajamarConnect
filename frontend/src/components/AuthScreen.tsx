import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, CalendarDays, CarFront, GraduationCap, LockKeyhole, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/api-errors';

export function AuthScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrorMessage('');

    const normalizedEmail = email.trim();
    if (!normalizedEmail || password.length === 0) {
      setErrorMessage('Introduce tu correo institucional y tu contraseña.');
      return;
    }

    setSubmitting(true);
    try {
      await login(normalizedEmail, password);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'No se pudo iniciar sesión.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col justify-between">
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between gap-4">
        <span className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap">
          TajamarConnect
        </span>
        <span className="text-xs text-slate-400 whitespace-nowrap">
          Acceso institucional · Tajamar
        </span>
      </header>

      <main className="w-full max-w-6xl mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        <div className="lg:col-span-6 space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-wide text-indigo-400">
              Comunidad del Instituto Tecnológico
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-50 leading-[1.15]">
              Conecta con otros estudiantes en eventos y trayectos diarios
            </h1>
            <p className="text-base text-slate-400 leading-relaxed max-w-xl">
              Organiza hackathons con equipos por plazas, descubre quedadas abiertas y comparte
              coche con compañeros revisando sus observaciones de perfil.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80">
            <div className="pt-4 space-y-1.5">
              <div className="flex items-center gap-2 text-slate-200 font-medium text-sm">
                <CalendarDays className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>Calendario de eventos</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Eventos abiertos por categorías y hackathones con límite de integrantes por equipo.
              </p>
            </div>
            <div className="pt-4 space-y-1.5">
              <div className="flex items-center gap-2 text-slate-200 font-medium text-sm">
                <CarFront className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>Viajes compartidos</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Publica rutas de ida o ida y vuelta, vincúlalas a eventos y gestiona solicitudes.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 sm:p-8 shadow-sm">
            <div className="pb-5 mb-5 border-b border-slate-800/80 space-y-1">
              <h2 className="font-display text-xl font-bold text-slate-50">Iniciar sesión</h2>
              <p className="text-xs text-slate-400">
                Accede con la cuenta ya registrada en el portal compartido del centro.
              </p>
            </div>

            <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-300">
                  Correo institucional
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="nombre.apellido@tajamar365.com"
                    className="w-full bg-[#0B1120] border border-slate-800 rounded-lg pl-9 pr-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
                  Contraseña
                </label>
                <div className="relative">
                  <LockKeyhole className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#0B1120] border border-slate-800 rounded-lg pl-9 pr-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              {errorMessage && (
                <p role="alert" className="text-xs text-rose-400 leading-relaxed">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4" />
                <span>{submitting ? 'Verificando sesión...' : 'Entrar'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-5 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4 border-t border-slate-900">
        <span>TajamarConnect · Red estudiantil de eventos y movilidad</span>
        <span>Conectado a la API REST del campus</span>
      </footer>
    </div>
  );
}
