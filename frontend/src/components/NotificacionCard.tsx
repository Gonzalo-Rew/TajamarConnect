import {
  CalendarDays,
  CarFront,
  Info,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type {
  NotificacionDto,
  NotificacionEstado,
  NotificacionTipo,
} from "../api/generated/models";
import type { MainTab } from "../types/ui";

interface NotificacionCardProps {
  notification: NotificacionDto;
  destination: MainTab | null;
  isMutating: boolean;
  onRespond: (accept: boolean) => Promise<void>;
  onDelete: (idNotificacion: number) => Promise<void>;
  onMarkRead: (idNotificacion: number) => Promise<void>;
  onNavigate: (tab: MainTab) => void;
}

interface NotificationPresentation {
  label: string;
  Icon: LucideIcon;
  iconClassName: string;
}

const TYPE_PRESENTATION: Record<NotificacionTipo, NotificationPresentation> = {
  team_invite: {
    label: "Invitación a equipo",
    Icon: UsersRound,
    iconClassName: "bg-indigo-500/15 text-indigo-300",
  },
  team_update: {
    label: "Actualización de equipo",
    Icon: UsersRound,
    iconClassName: "bg-violet-500/15 text-violet-300",
  },
  event_update: {
    label: "Actualización de evento",
    Icon: CalendarDays,
    iconClassName: "bg-amber-500/15 text-amber-300",
  },
  ride_request: {
    label: "Solicitud de viaje",
    Icon: CarFront,
    iconClassName: "bg-sky-500/15 text-sky-300",
  },
  ride_update: {
    label: "Actualización de viaje",
    Icon: CarFront,
    iconClassName: "bg-teal-500/15 text-teal-300",
  },
  info: {
    label: "Aviso",
    Icon: Info,
    iconClassName: "bg-slate-500/15 text-slate-300",
  },
};

const STATE_LABEL: Record<NotificacionEstado, string> = {
  pendiente: "Pendiente",
  aceptada: "Aceptada",
  rechazada: "Rechazada",
  info: "Informativa",
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export function NotificacionCard({
  notification,
  destination,
  isMutating,
  onRespond,
  onDelete,
  onMarkRead,
  onNavigate,
}: NotificacionCardProps) {
  const presentation = TYPE_PRESENTATION[notification.tipo];
  const { Icon } = presentation;
  const content = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block text-[11px] font-medium text-slate-400">
            {presentation.label}
          </span>
          <span className="block break-words text-sm font-semibold text-slate-100">
            {notification.titulo}
          </span>
        </span>
        {!notification.leida && (
          <span
            aria-label="No leída"
            className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-400"
          />
        )}
      </span>
      <span className="mt-1 block text-xs leading-relaxed text-slate-300">
        {notification.mensaje}
      </span>
      <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
        <time dateTime={notification.fechaCreacion}>
          {formatDate(notification.fechaCreacion)}
        </time>
        <span aria-hidden="true">·</span>
        <span>{STATE_LABEL[notification.estado]}</span>
        {notification.modoInteraccion === "interactiva" &&
          notification.estado === "pendiente" && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-indigo-300">Requiere atención</span>
            </>
          )}
      </span>
    </>
  );

  return (
    <article
      className={`rounded-lg border p-3 transition-colors ${
        notification.leida
          ? "border-slate-800 bg-slate-900/60"
          : "border-indigo-500/30 bg-indigo-500/5"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${presentation.iconClassName}`}
        >
          <Icon className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          {destination ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={() => onNavigate(destination)}
              aria-label={`Abrir ${notification.titulo}`}
              className="block w-full text-left hover:text-slate-100"
            >
              {content}
            </button>
          ) : (
            <div>{content}</div>
          )}

          {notification.modoInteraccion === 'interactiva' && notification.estado === 'pendiente' &&
            (((notification.tipo === 'team_invite' || notification.tipo === 'team_update') && !!notification.idEquipo && !!notification.idEvento) ||
             (notification.tipo === 'ride_request' && !!notification.idTrayecto && !!notification.idCursosUsuariosEmisor)) && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={isMutating} onClick={() => void onRespond(true)}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50">Aceptar</button>
              <button type="button" disabled={isMutating} onClick={() => void onRespond(false)}
                className="rounded-lg border border-slate-600 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-50">Rechazar</button>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {!notification.leida && (
              <button
                type="button"
                onClick={() => void onMarkRead(notification.idNotificacion)}
                disabled={isMutating}
                className="text-xs text-indigo-300 hover:text-indigo-200 disabled:opacity-50"
              >
                Marcar como leída
              </button>
            )}
            {!(notification.tipo === 'team_update' && notification.estado === 'pendiente') && (
            <button
              type="button"
              onClick={() => void onDelete(notification.idNotificacion)}
              disabled={isMutating}
              className="text-xs text-slate-400 hover:text-rose-300 disabled:opacity-50"
            >
              Eliminar
            </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
