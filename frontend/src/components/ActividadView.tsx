import { History } from 'lucide-react';
import { FeaturePlaceholder } from './FeaturePlaceholder';

interface ActividadViewProps {
  onNavigateToEvents: () => void;
  onNavigateToRides: () => void;
}

export function ActividadView(_props: ActividadViewProps) {
  return (
    <FeaturePlaceholder
      title="Actividad reciente"
      description="Historial de eventos, trayectos, equipos y perfil. TODO: conectar actividadList con filtro por categoría."
      icon={<History className="w-5 h-5" />}
    />
  );
}
