import { canModerate } from '../lib/moderation';
import { ProfileModeration } from './ProfileModeration';
import { UserRound as SectionIcon } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, Database, Loader2, RefreshCw, Save } from 'lucide-react';
import { perfilGet, perfilUpdate } from '../api/generated/api';
import type { PerfilCompletoDto } from '../api/generated/models';
import { Avatar } from './Avatar';

function formatDbDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const datePart = dateStr.split('T')[0] ?? dateStr;
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  return `${d} ${months[m - 1] ?? m} ${y}`;
}

function getRoleTitle(role: string): string {
  const normalized = role.trim().toUpperCase();
  if (normalized === 'ADMINISTRADOR' || normalized === 'ADMIN') {
    return 'Administrador del campus';
  }
  if (normalized === 'PROFESOR') {
    return 'Profesor';
  }
  return 'Alumno';
}

function getRoleColorClass(role: string): string {
  const normalized = role.trim().toUpperCase();
  if (normalized === 'ADMINISTRADOR' || normalized === 'ADMIN') {
    return 'text-indigo-300';
  }
  if (normalized === 'PROFESOR') {
    return 'text-amber-300';
  }
  return 'text-slate-300';
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function PerfilView() {
  const [profileData, setProfileData] = useState<PerfilCompletoDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [observaciones, setObservaciones] = useState('');
  const [vehiculo, setVehiculo] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await perfilGet();
      if (response.status === 200) {
        setProfileData(response.data);
        setObservaciones(response.data.usuario.perfil?.observaciones ?? '');
        setVehiculo(response.data.usuario.perfil?.vehiculo ?? '');
      } else {
        setLoadError('No se pudo cargar tu perfil.');
      }
    } catch (err: unknown) {
      setLoadError(extractErrorMessage(err, 'Error al cargar el perfil.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSavedNotice(false);

    const trimmedObs = observaciones.trim();
    const trimmedVeh = vehiculo.trim();

    try {
      const response = await perfilUpdate({
        observaciones: trimmedObs.length > 0 ? trimmedObs : null,
        vehiculo: trimmedVeh.length > 0 ? trimmedVeh : null,
      });

      if (response.status === 200) {
        setProfileData(response.data);
        setObservaciones(response.data.usuario.perfil?.observaciones ?? '');
        setVehiculo(response.data.usuario.perfil?.vehiculo ?? '');
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2500);
      } else {
        setSaveError('No se pudieron guardar los cambios.');
      }
    } catch (err: unknown) {
      setSaveError(extractErrorMessage(err, 'Error al guardar los cambios del perfil.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <section className="bg-[#111827] border border-slate-800 rounded-xl p-10 flex items-center justify-center gap-3 text-sm text-slate-300">
        <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
        <span>Cargando perfil...</span>
      </section>
    );
  }

  if (loadError || !profileData) {
    return (
      <section className="bg-[#111827] border border-slate-800 rounded-xl p-8 text-center space-y-4">
        <div className="inline-flex items-center gap-2 text-sm text-rose-300">
          <AlertCircle className="w-4 h-4" />
          <span>{loadError ?? 'No se pudo cargar el perfil.'}</span>
        </div>
        <div>
          <button
            type="button"
            onClick={() => void loadProfile()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reintentar</span>
          </button>
        </div>
      </section>
    );
  }

  const { usuario, contadores } = profileData;
  const fullName = [usuario.nombre, usuario.apellidos].filter(Boolean).join(' ');
  const course = usuario.curso;

  return (
    <section className="space-y-6">
      <div className="section-heading space-y-1.5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
          <SectionIcon aria-hidden="true" />
          Mi Perfil Estudiantil
        </h1>
        <p className="text-sm text-slate-400">
          Tu curso y rol se sincronizan automáticamente desde la base de datos académica y tus
          observaciones ayudan a otros conductores al solicitar trayectos.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Summary Card */}
        <div className="lg:col-span-4 bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-4">
            <Avatar src={usuario.imagen} name={fullName} size="lg" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-slate-50 truncate">
                {fullName}
              </h2>
              <p className={`text-xs truncate ${getRoleColorClass(usuario.role)}`}>
                {getRoleTitle(usuario.role)}
              </p>
              {course?.nombre && (
                <p className="text-xs text-slate-300 truncate mt-0.5">{course.nombre}</p>
              )}
              <p className="text-xs text-slate-400 truncate mt-0.5">{usuario.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-800 text-center">
            <div>
              <p className="font-mono-tabular text-xl font-bold text-slate-50">
                {contadores.eventosInscritos}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Eventos</p>
            </div>
            <div>
              <p className="font-mono-tabular text-xl font-bold text-slate-50">
                {contadores.trayectosComoConductor}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Conducidos</p>
            </div>
            <div>
              <p className="font-mono-tabular text-xl font-bold text-slate-50">
                {contadores.trayectosComoPasajero}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Pasajero</p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-2">
            <p className="text-xs font-medium text-slate-300">
              Vista previa para conductores
            </p>
            <p className="text-xs text-slate-400 leading-relaxed bg-[#0B1120] border border-slate-800 rounded-lg p-3.5">
              {observaciones.trim() || 'Sin observaciones escritas todavía.'}
            </p>
          </div>
        </div>

        {/* Right Editable Form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-8 bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div className="p-4 rounded-lg bg-[#0B1120] border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Database className="w-3.5 h-3.5 text-indigo-400" />
                <span>Curso actual (sincronizado automáticamente de BBDD)</span>
              </span>
              <span className="font-mono-tabular text-[11px] text-slate-400">
                IDUsuario #{usuario.idUsuario} · Matrícula #{usuario.idCursosUsuarios}
              </span>
            </div>

            {course ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
                <p className="text-sm font-semibold text-slate-100">{course.nombre}</p>
                <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-slate-400 shrink-0">
                  <span>
                    {formatDbDate(course.fechaInicio)} – {formatDbDate(course.fechaFin)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={course.activo ? 'text-emerald-300' : 'text-slate-500'}>
                    {course.activo ? 'Activo' : 'Finalizado'}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400">Sin curso asignado.</p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="profile-observations"
                className="block text-sm font-semibold text-slate-100"
              >
                Observaciones sobre mí
              </label>
              <span className="text-[11px] font-mono-tabular text-slate-500">
                {observaciones.length}/500
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Describe hábitos de viaje, puntualidad, equipaje o temas de conversación. Esto se
              mostrará directamente al conductor cuando solicites unirte a un viaje.
            </p>
            <textarea
              id="profile-observations"
              rows={4}
              maxLength={500}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Ej. Soy puntual, no fumo, llevo mochila pequeña y me interesa hablar sobre desarrollo web..."
              className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="profile-vehicle"
                className="block text-xs font-medium text-slate-300"
              >
                Vehículo habitual (opcional)
              </label>
              <span className="text-[11px] font-mono-tabular text-slate-500">
                {vehiculo.length}/150
              </span>
            </div>
            <input
              id="profile-vehicle"
              type="text"
              maxLength={150}
              value={vehiculo}
              onChange={(e) => setVehiculo(e.target.value)}
              placeholder="Si conduces, modelo y plazas"
              className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="min-h-[20px]">
              {savedNotice && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                  <Check className="w-4 h-4" />
                  Perfil y observaciones actualizados
                </span>
              )}
              {saveError && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-300">
                  <AlertCircle className="w-4 h-4" />
                  {saveError}
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
            </button>
          </div>
        </form>
      </div>
      {canModerate(usuario.role) && <ProfileModeration me={usuario.idCursosUsuarios} />}
    </section>
  );
}
