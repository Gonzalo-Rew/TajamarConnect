import { canModerate } from '../lib/moderation';
import type { NotificacionDto } from '../api/generated/models';
import { useEffect, useImperativeHandle, useMemo, useState, type Ref } from 'react';
import type { FormEvent } from 'react';
import { Check, Crown, Pencil, Plus, Trash2, UserMinus, Users, X } from 'lucide-react';
import {
  equiposCancelInvitation,
  equiposListRequests,
  equiposRequestAccess,
  equiposRespondRequest,
  equiposCreate,
  equiposDelete,
  equiposLeave,
  equiposRespondInvitation,
  equiposTransferOwner,
  equiposUpdate,
} from '../api/generated/api';
import {
  MiembroEquipoEstado,
  type AuthenticatedUserDto,
  type EquipoHackathonDto,
  type EventoDetalleDto,
  type UsuarioCampusDto,
} from '../api/generated/models';
import { getErrorMessage } from '../lib/api-errors';

interface EquiposHackathonProps {
  evento: EventoDetalleDto;
  closed: boolean;
  currentUser: AuthenticatedUserDto;
  usuarios: UsuarioCampusDto[];
  formRef: Ref<{ open: () => void }>;
  onChanged: () => Promise<void>;
}

interface TeamFormState {
  editingTeam: EquipoHackathonDto | null;
  nombre: string;
  ideaProyecto: string;
  maxMiembros: number;
  memberIds: number[];
  invitedIds: number[];
}

const EMPTY_FORM: Omit<TeamFormState, 'editingTeam'> = {
  nombre: '',
  ideaProyecto: '',
  maxMiembros: 4,
  memberIds: [],
  invitedIds: [],
};

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function EquiposHackathon({
  evento,
  closed,
  currentUser,
  usuarios,
  formRef,
  onChanged,
}: EquiposHackathonProps) {
  const [form, setForm] = useState<TeamFormState | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const maxAllowed = Math.max(2, evento.maxPorGrupo ?? 12);
  const me = currentUser.idCursosUsuarios;

  const moderator = canModerate(currentUser.role);
  const [requests, setRequests] = useState<NotificacionDto[]>([]);
  const [requestError, setRequestError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setRequestError(false);
    if (closed) return;
    equiposListRequests(evento.idEvento, { signal: controller.signal }).then(response => {
      if (controller.signal.aborted) return;
      if (response.status === 200) setRequests(response.data);
      else setRequestError(true);
    }).catch(() => {
      if (!controller.signal.aborted) setRequestError(true);
    });
    return () => controller.abort();
  }, [evento, refresh, closed]);

  const isOwner = (equipo: EquipoHackathonDto): boolean => equipo.idOwner === me;
  const confirmed = (equipo: EquipoHackathonDto, id: number): boolean =>
    equipo.miembros.some(
      (miembro) =>
        miembro.idCursosUsuarios === id && miembro.estado === MiembroEquipoEstado.confirmado,
    );
  const pending = (equipo: EquipoHackathonDto, id: number): boolean =>
    equipo.miembros.some(
      (miembro) =>
        miembro.idCursosUsuarios === id && miembro.estado === MiembroEquipoEstado.pendiente,
    );
  const myTeam = evento.equipos.find((equipo) => confirmed(equipo, me));
  const myInvitations = evento.equipos.filter((equipo) => pending(equipo, me));

  const editingTeamId = form?.editingTeam?.idEquipo ?? null;
  const confirmedElsewhereIds = useMemo(() => {
    const ids = new Set<number>();
    evento.equipos.forEach((equipo) => {
      if (equipo.idEquipo === editingTeamId) return;
      equipo.miembros.forEach((miembro) => {
        if (miembro.estado === MiembroEquipoEstado.confirmado) {
          ids.add(miembro.idCursosUsuarios);
        }
      });
    });
    return ids;
  }, [evento.equipos, editingTeamId]);

  const runAction = async (action: () => Promise<unknown>, successMessage: string): Promise<void> => {
    setActionError('');
    setNotice('');
    setBusy(true);
    try {
      await action();
      setRefresh(n => n + 1);
      await onChanged();
      setNotice(successMessage);
    } catch (error) {
      setActionError(getErrorMessage(error, 'No se pudo completar la acción.'));
    } finally {
      setBusy(false);
    }
  };

  const openCreateForm = (): void => {
    setForm({ ...EMPTY_FORM, editingTeam: null, maxMiembros: maxAllowed });
    setSearchTerm('');
    setFormError('');
  };

  useImperativeHandle(formRef, () => ({ open: openCreateForm }));

  const openEditForm = (equipo: EquipoHackathonDto): void => {
    if (!isOwner(equipo) && !moderator) return;
    setForm({
      editingTeam: equipo,
      nombre: equipo.nombre,
      ideaProyecto: equipo.ideaProyecto,
      maxMiembros: Math.min(Math.max(2, equipo.maxMiembros), maxAllowed),
      memberIds: equipo.miembros
        .filter(
          (miembro) =>
            miembro.estado === MiembroEquipoEstado.confirmado &&
            miembro.idCursosUsuarios !== equipo.idOwner,
        )
        .map((miembro) => miembro.idCursosUsuarios),
      invitedIds: equipo.miembros
        .filter((miembro) => miembro.estado === MiembroEquipoEstado.pendiente)
        .map((miembro) => miembro.idCursosUsuarios),
    });
    setSearchTerm('');
    setFormError('');
  };

  const filteredUsuarios = useMemo(() => {
    const query = normalizeSearch(searchTerm);
    return usuarios.filter((usuario) => {
      if (usuario.idCursosUsuarios === (form?.editingTeam?.idOwner ?? me)) return false;
      if (!query) return true;
      const fullName = normalizeSearch(`${usuario.nombre} ${usuario.apellidos ?? ''}`);
      const email = normalizeSearch(usuario.email);
      return fullName.includes(query) || email.includes(query);
    });
  }, [usuarios, searchTerm, me, form?.editingTeam?.idOwner]);

  const toggleFormId = (field: 'memberIds' | 'invitedIds', id: number): void => {
    if (!form) return;
    setForm({
      ...form,
      [field]: form[field].includes(id)
        ? form[field].filter((value) => value !== id)
        : [...form[field], id],
    });
  };

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!form) return;
    setFormError('');

    if (!form.nombre.trim() || !form.ideaProyecto.trim()) {
      setFormError('Escribe el nombre y la idea del proyecto.');
      return;
    }
    if (form.maxMiembros < 2 || form.maxMiembros > maxAllowed) {
      setFormError(`El equipo debe tener entre 2 y ${maxAllowed} integrantes.`);
      return;
    }

    const editing = form.editingTeam;
    await runAction(async () => {
      if (editing) {
        const response = await equiposUpdate(evento.idEvento, editing.idEquipo, {
          nombre: form.nombre.trim(),
          ideaProyecto: form.ideaProyecto.trim(),
          maxMiembros: form.maxMiembros,
          memberIds: form.memberIds,
          invitedIds: form.invitedIds,
        });
        if (response.status !== 200) {
          throw new Error(response.data.detail ?? response.data.title ?? 'No se pudo actualizar.');
        }
      } else {
        const response = await equiposCreate(evento.idEvento, {
          nombre: form.nombre.trim(),
          ideaProyecto: form.ideaProyecto.trim(),
          maxMiembros: form.maxMiembros,
          invitedIds: form.invitedIds,
        });
        if (response.status !== 201) {
          throw new Error(response.data.detail ?? response.data.title ?? 'No se pudo crear.');
        }
      }
    }, editing ? 'Equipo actualizado.' : 'Equipo creado.');

    setForm(null);
  };

  const respondInvitation = (equipo: EquipoHackathonDto, decision: 'accepted' | 'declined'): void => {
    void runAction(async () => {
      const response = await equiposRespondInvitation(evento.idEvento, equipo.idEquipo, {
        decision,
      });
      if (response.status !== 200) {
        throw new Error(response.data.detail ?? response.data.title ?? 'No se pudo responder.');
      }
    }, decision === 'accepted' ? 'Invitación aceptada.' : 'Invitación rechazada.');
  };

  return (
    <div className="space-y-4">
      {requestError && <p role="alert" className="text-sm text-rose-300">
        No se pudieron cargar las solicitudes. <button className="underline" onClick={() => setRefresh(n => n + 1)}>Reintentar</button>
      </p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-300" />
          <h3 className="font-display text-sm font-bold text-slate-100">Equipos del hackathon</h3>
          <span className="font-mono-tabular text-[11px] text-slate-500">
            {evento.equipos.length} equipos
          </span>
        </div>
        {!closed && !myTeam && (
          <button
            type="button"
            disabled={busy}
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Crear equipo
          </button>
        )}
      </div>

      {!closed && myInvitations.length > 0 && (
        <div className="space-y-2">
          {myInvitations.map((equipo) => (
            <div
              key={`invite-${equipo.idEquipo}`}
              className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/30 space-y-2"
            >
              <p className="text-xs text-indigo-100">
                Te han invitado al equipo <strong>{equipo.nombre}</strong>.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => respondInvitation(equipo, 'accepted')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-indigo-600 rounded-md disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3 h-3" /> Aceptar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => respondInvitation(equipo, 'declined')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-300 bg-slate-800 rounded-md disabled:opacity-50 cursor-pointer"
                >
                  <X className="w-3 h-3" /> Rechazar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {evento.equipos.length === 0 ? (
        <p className="text-xs text-slate-400 bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-4 text-center">
          Todavía no hay equipos. Crea el primero para empezar el hackathon.
        </p>
      ) : (
        <div className="space-y-3">
          {evento.equipos.map((equipo) => {
            const owner = isOwner(equipo);
            const manage = moderator || (owner && !closed);
            const applications = requests.filter(r => r.idEquipo === equipo.idEquipo);
            const applied = applications.some(r => r.idCursosUsuariosEmisor === me);
            const member = confirmed(equipo, me);
            const confirmedMembers = equipo.miembros.filter(
              (m) => m.estado === MiembroEquipoEstado.confirmado,
            );
            const pendingMembers = equipo.miembros.filter(
              (m) => m.estado === MiembroEquipoEstado.pendiente,
            );

            return (
              <div key={equipo.idEquipo} id={'team-' + equipo.idEquipo} tabIndex={-1} className="scroll-mt-24 focus:ring-2 focus:ring-indigo-400 p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-100 flex items-center gap-1.5 truncate">
                      {equipo.nombre}
                      {owner && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
                    </p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {equipo.ideaProyecto || 'Sin idea de proyecto todavía.'}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                    {confirmedMembers.length}/{equipo.maxMiembros}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {confirmedMembers.map((miembro) => (
                    <span
                      key={miembro.idMiembroEquipo}
                      className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-full bg-slate-800 text-slate-300"
                    >
                      {miembro.nombre}
                      {miembro.idCursosUsuarios === equipo.idOwner && (
                        <Crown className="w-2.5 h-2.5 text-amber-300" />
                      )}
                    </span>
                  ))}
                  {pendingMembers.map((miembro) => (
                    <span
                      key={miembro.idMiembroEquipo}
                      className="text-[10px] px-2 py-1 rounded-full border border-dashed border-slate-700 text-slate-500"
                    >
                      {miembro.nombre} · pendiente
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!closed && !myTeam && !pending(equipo, me) && !requestError && (
                    applied ? <span className="text-sm text-amber-300">Solicitud pendiente</span> :
                      <button type="button" className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-60"
                        disabled={busy || equipo.miembros.length >= equipo.maxMiembros}
                        onClick={() => void runAction(async () => {
                          const res = await equiposRequestAccess(evento.idEvento, equipo.idEquipo);
                          if (res.status !== 204) throw new Error(res.data.detail ?? 'No se pudo enviar la solicitud.');
                        }, 'Solicitud enviada al responsable del equipo.')}>
                        {equipo.miembros.length >= equipo.maxMiembros ? 'Equipo completo' : 'Solicitar unirme'}
                      </button>
                  )}
                  {!closed && manage && applications.map(request => (
                    <div key={request.idNotificacion} className="flex w-full flex-wrap items-center gap-2 rounded-lg bg-slate-800 p-3 text-sm">
                      <span className="mr-auto">{request.nombreEmisor ?? request.mensaje}</span>
                      {(['accepted', 'declined'] as const).map(decision => (
                        <button key={decision} type="button" disabled={busy}
                          className={decision === 'accepted' ? 'rounded-lg bg-indigo-600 px-3 py-2 text-white' : 'p-2 text-rose-300'}
                          onClick={() => void runAction(async () => {
                            const result = await equiposRespondRequest(evento.idEvento, equipo.idEquipo,
                              { idNotificacion: request.idNotificacion, decision });
                            if (result.status !== 204) throw new Error(result.data.detail ?? 'No se pudo responder.');
                          }, decision === 'accepted' ? 'Solicitud aceptada.' : 'Solicitud rechazada.')}>
                          {decision === 'accepted' ? 'Aceptar' : 'Rechazar'}
                        </button>
                      ))}
                    </div>
                  ))}
                  {manage && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openEditForm(equipo)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-slate-100 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" /> Editar
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            const response = await equiposDelete(evento.idEvento, equipo.idEquipo);
                            if (response.status !== 204) {
                              throw new Error('No se pudo eliminar el equipo.');
                            }
                          }, 'Equipo eliminado.')
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Eliminar
                      </button>
                    </>
                  )}

                  {!closed && member && !owner && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          const response = await equiposLeave(evento.idEvento, equipo.idEquipo);
                          if (response.status !== 204) {
                            throw new Error('No se pudo salir del equipo.');
                          }
                        }, 'Has salido del equipo.')
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer"
                    >
                      <UserMinus className="w-3 h-3" /> Salir
                    </button>
                  )}

                  {!closed && manage &&
                    confirmedMembers
                      .filter((miembro) => miembro.idCursosUsuarios !== equipo.idOwner)
                      .map((miembro) => (
                        <button
                          key={`transfer-${miembro.idCursosUsuarios}`}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(async () => {
                              const response = await equiposTransferOwner(
                                evento.idEvento,
                                equipo.idEquipo,
                                { nuevoOwnerIdCursosUsuarios: miembro.idCursosUsuarios },
                              );
                              if (response.status !== 200) {
                                throw new Error('No se pudo transferir el liderazgo.');
                              }
                            }, 'Liderazgo transferido.')
                          }
                          className="text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer"
                        >
                          Transferir a {miembro.nombre}
                        </button>
                      ))}

                  {!closed && manage &&
                    pendingMembers.map((miembro) => (
                      <button
                        key={`cancel-${miembro.idCursosUsuarios}`}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            const response = await equiposCancelInvitation(
                              evento.idEvento,
                              equipo.idEquipo,
                              miembro.idCursosUsuarios,
                            );
                            if (response.status !== 204) {
                              throw new Error('No se pudo cancelar la invitación.');
                            }
                          }, 'Invitación cancelada.')
                        }
                        className="text-[11px] text-slate-500 hover:text-slate-300 cursor-pointer"
                      >
                        Cancelar invitación a {miembro.nombre}
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {actionError && <p role="alert" className="text-sm text-rose-300">{actionError}</p>}
      {notice && <p role="status" className="text-sm text-emerald-300">{notice}</p>}

      {form && (!closed || (form.editingTeam && moderator)) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <form
            onSubmit={(event) => void handleFormSubmit(event)}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#111827] border border-slate-800 rounded-xl shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-bold text-slate-50">
                {form.editingTeam ? 'Editar equipo' : 'Crear equipo'}
              </h4>
              <button
                type="button"
                onClick={() => setForm(null)}
                aria-label="Cerrar"
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="equipo-nombre" className="text-xs text-slate-300">Nombre</label>
              <input
                id="equipo-nombre"
                maxLength={100}
                value={form.nombre}
                onChange={(event) => setForm({ ...form, nombre: event.target.value })}
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="equipo-idea" className="text-xs text-slate-300">Idea del proyecto</label>
              <textarea
                id="equipo-idea"
                maxLength={500}
                rows={3}
                value={form.ideaProyecto}
                onChange={(event) => setForm({ ...form, ideaProyecto: event.target.value })}
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="equipo-max" className="text-xs text-slate-300">
                Máximo de integrantes (2–{maxAllowed})
              </label>
              <input
                id="equipo-max"
                type="number"
                min={2}
                max={maxAllowed}
                value={form.maxMiembros}
                onChange={(event) => setForm({ ...form, maxMiembros: Number(event.target.value) })}
                className="w-28 bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            {!closed && <div className="space-y-2">
              <label htmlFor="equipo-buscar" className="text-xs text-slate-300">
                Compañeros del curso activo
              </label>
              <input
                id="equipo-buscar"
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Buscar por nombre, apellidos o correo..."
                className="w-full bg-[#0B1120] border border-slate-800 rounded-lg px-3 py-2 text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
              />
              <div className="max-h-48 overflow-y-auto space-y-1 rounded-lg border border-slate-800 bg-[#0B1120] p-2">
                {filteredUsuarios.length === 0 ? (
                  <p className="px-2 py-3 text-center text-[11px] text-slate-500">
                    Sin resultados para “{searchTerm.trim()}”.
                  </p>
                ) : (
                  filteredUsuarios.map((usuario) => {
                    const existingMember = form.editingTeam && confirmed(form.editingTeam, usuario.idCursosUsuarios);
                    const inAnotherTeam = confirmedElsewhereIds.has(usuario.idCursosUsuarios);
                    return (
                      <label
                        key={usuario.idCursosUsuarios}
                        className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-slate-300 hover:bg-slate-800/60 ${
                          inAnotherTeam ? 'opacity-60' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={
                            form.memberIds.includes(usuario.idCursosUsuarios) ||
                            form.invitedIds.includes(usuario.idCursosUsuarios)
                          }
                          disabled={inAnotherTeam}
                          onChange={() => {
                            if (inAnotherTeam) return;
                            if (existingMember) {
                              toggleFormId('memberIds', usuario.idCursosUsuarios);
                              return;
                            }
                            const alreadyInvited = form.invitedIds.includes(
                              usuario.idCursosUsuarios,
                            );
                            const count = form.memberIds.length + form.invitedIds.length;
                            if (!alreadyInvited && count >= form.maxMiembros - 1) return;
                            toggleFormId('invitedIds', usuario.idCursosUsuarios);
                          }}
                          className="accent-indigo-500"
                        />
                        <span className="truncate">
                          {usuario.nombre}
                          {usuario.apellidos ? ` ${usuario.apellidos}` : ''} · {usuario.email}
                        </span>
                        {inAnotherTeam ? (
                          <span className="ml-auto text-[10px] text-slate-500">En otro equipo</span>
                        ) : (
                          <>
                            {form.memberIds.includes(usuario.idCursosUsuarios) && (
                              <span className="ml-auto text-[10px] text-emerald-300">Confirmado</span>
                            )}
                            {existingMember && !form.memberIds.includes(usuario.idCursosUsuarios) && (
                              <span className="ml-auto text-xs text-rose-300">Se retirará al guardar</span>
                            )}
                            {form.invitedIds.includes(usuario.idCursosUsuarios) && (
                              <span className="ml-auto text-[10px] text-amber-300">Invitado</span>
                            )}
                          </>
                        )}
                      </label>
                    );
                  })
                )}
              </div>
            </div>}

            {formError && <p className="text-xs text-rose-400">{formError}</p>}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setForm(null)}
                className="px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-md cursor-pointer"
              >
                {form.editingTeam ? 'Guardar cambios' : 'Crear equipo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
