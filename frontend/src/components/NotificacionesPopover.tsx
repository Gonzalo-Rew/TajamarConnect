import { X } from 'lucide-react';

interface NotificacionesPopoverProps {
  onClose: () => void;
}

export function NotificacionesPopover({ onClose }: NotificacionesPopoverProps) {
  return (
    <div className="absolute right-0 mt-2 w-80 bg-[#0B1120] border border-slate-800 rounded-lg shadow-xl z-50 p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-slate-100 font-semibold">Notificaciones</h3>
        <button 
          onClick={onClose} 
          className="text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="text-slate-400 text-sm">
        Aquí aparecerán tus notificaciones.
      </div>
    </div>
  );
}
