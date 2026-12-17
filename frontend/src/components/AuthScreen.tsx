import { Brand } from './Brand';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react';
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
    <div className="access min-h-dvh flex flex-col">
      <header className="mx-auto w-full max-w-6xl px-5 py-6 text-xl sm:px-8">
        <Brand />
      </header>
      <main className="m-auto grid w-full max-w-6xl items-center gap-8 px-5 pb-12 sm:px-8 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
        <div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Tu comunidad, <span className="block text-indigo-300">más cerca.</span>
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-slate-300 sm:text-lg">
            Descubre eventos, forma equipo en hackathons y comparte coche para ir a Tajamar.
          </p>
          <img src="/campus.svg" alt="" className="mt-8 hidden w-full lg:block" />
        </div>

        <div className="rounded-3xl border border-slate-700 bg-[#111827] p-5 shadow-2xl sm:p-10">
          <h2 className="text-2xl font-bold tracking-tight">Iniciar sesión</h2>
          <p className="mb-7 mt-2 text-sm text-slate-300">
            Usa tu cuenta del portal de Tajamar.
          </p>

          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-300">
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
                  className="w-full bg-[#0B1120] border border-slate-800 rounded-lg pl-10 pr-3.5 py-3 text-base text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-300">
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
                  className="w-full bg-[#0B1120] border border-slate-800 rounded-lg pl-10 pr-3.5 py-3 text-base text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>

            {errorMessage && (
              <p role="alert" className="text-sm text-rose-400 leading-relaxed">
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 cursor-pointer"
            >
              <span>{submitting ? 'Verificando sesión...' : 'Entrar'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
