import { Brand } from './Brand';
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, GraduationCap, LogOut, UserRound} from "lucide-react";
import type { AuthenticatedUserDto, NotificacionDto } from "../api/generated/models";
import type { MainTab } from "../types/ui";
import { Avatar } from "./Avatar";
import { NotificacionesPopover } from "./NotificacionesPopover";

interface TopNavProps {
  activeTab: MainTab | null;
  onSelectTab: (tab: MainTab, item?: NotificacionDto) => void;
  onResponded: (tab: MainTab) => void;
  user: AuthenticatedUserDto;
  onLogout: () => void;
}

const NAV_ITEMS: { id: MainTab; label: string }[] = [
  { id: 'eventos', label: 'Eventos' },
  { id: 'viajes', label: 'Viajes' },
  { id: 'actividad', label: 'Actividad' },
];

function getRoleLabel(role: string): string | null {
  if (role === "ADMINISTRADOR") return "Admin";
  if (role === "PROFESOR") return "Profesor";
  return null;
}

export function TopNav({
  activeTab,
  onSelectTab,
  onResponded,
  user,
  onLogout,
}: TopNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const roleLabel = getRoleLabel(user.role);
  const fullName =
    `${user.nombre}${user.apellidos ? ` ${user.apellidos}` : ""}`.trim();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent): void => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
        notifRef.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [notifOpen]);

  return (
    <header className="sticky top-0 z-30 bg-[#0B1120]/95 backdrop-blur border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-2 sm:px-6 h-16 flex items-center justify-between gap-2 lg:gap-8">
        <button
          type="button"
          onClick={() => onSelectTab("eventos")}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap
 shrink-0 hover:text-indigo-300 transition-colors cursor-pointer"
        >
          <Brand />
        </button>

        <nav
          aria-label="Secciones principales"
          className="hidden lg:flex items-center gap-2"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <a
                aria-current={isActive ? 'page' : undefined}
                key={item.id}
                href={'/' + item.id}
                onClick={event => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  onSelectTab(item.id);
                }}
                className={`relative px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors
 cursor-pointer ${
   isActive ? "text-slate-50" : "text-slate-400 hover:text-slate-200"
 }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-indigo-500 rounded-full"
                  />
                )}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((open) => !open)}
              aria-expanded={notifOpen}
              aria-controls="notifications-popover"
              aria-label={
                unreadCount > 0
                  ? `Notificaciones, ${unreadCount} sin leer`
                  : "Notificaciones"
              }
              className={`relative flex items-center gap-1.5 py-2 px-2.5 rounded-lg border
 transition-colors cursor-pointer ${
   notifOpen ? "bg-[#111827] border-slate-700" : "bg-[#111827] border-slate-800"
 }`}
            >
              <Bell
                aria-hidden="true"
                className={`w-4 h-4 ${notifOpen ? "text-indigo-400" : "text-slate-400"}`}
              />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-none text-white"
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            <NotificacionesPopover
              isOpen={notifOpen}
              onClose={() => setNotifOpen(false)}
              onNavigate={onSelectTab}
              onResponded={onResponded}
              onUnreadCountChange={setUnreadCount}
            />
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-lg bg-[#111827] border
 border-slate-800 hover:border-slate-700 text-sm text-slate-100 transition-colors whitespace-nowrap
 cursor-pointer"
            >
              <span className="sr-only">Menú de usuario <span className="sm:hidden">{fullName}</span></span>
              <span aria-hidden="true" className="flex">
                <Avatar src={user.imagen} name={fullName} size="sm" />
              </span>
              <span className="hidden sm:inline max-w-[130px] truncate font-medium">
                {user.nombre}
              </span>
              {roleLabel && (
                <span
                  className={`hidden sm:inline text-[11px] font-medium ${
                    roleLabel === "Admin" ? "text-indigo-300" : "text-amber-300"
                  }`}
                >
                  {roleLabel}
                </span>
              )}
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {menuOpen && (
              <div
                className="absolute right-0 mt-2 w-72 max-w-[94vw] bg-[#111827] border border-slate-800 rounded-xl
 shadow-xl py-2 z-50"
              >
                <div className="px-4 py-3 border-b border-slate-800 space-y-1">
                  <p className="text-xs font-semibold text-slate-100 truncate">
                    {fullName}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {user.email}
                  </p>
                  {user.curso && (
                    <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-indigo-400" />
                      <span className="truncate">{user.curso.nombre}</span>
                    </p>
                  )}
                </div>

                <div className="px-2 pt-1 space-y-0.5">
                  <a
                    href="/perfil"
                    onClick={event => {
                      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      setMenuOpen(false);
                      onSelectTab('perfil');
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs rounded-lg transition-colors cursor-pointer ${
                      activeTab === 'perfil'
                        ? 'bg-indigo-500/15 text-indigo-200 font-medium'
                        : 'text-slate-200 hover:bg-slate-800/80'
                    }`}
                  >
                    <UserRound className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Mi perfil</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-rose-300
 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <nav
        aria-label="Navegación móvil"
        className="lg:hidden border-t border-slate-800/70 px-4 py-1.5 flex items-center justify-around
 gap-2"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <a
              aria-current={isActive ? 'page' : undefined}
              key={item.id}
              href={'/' + item.id}
              onClick={event => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  onSelectTab(item.id);
                }}
              className={`px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap transition-colors
 cursor-pointer ${
   isActive ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-slate-200"
 }`}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
    </header>
  );
}
