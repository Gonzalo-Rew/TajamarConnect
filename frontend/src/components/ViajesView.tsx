import { CarFront } from 'lucide-react';
import { FeaturePlaceholder } from './FeaturePlaceholder';

interface ViajesViewProps {
  onNavigateToEvents: () => void;
}

export function ViajesView(_props: ViajesViewProps) {
  return (
    <FeaturePlaceholder
      title="Viajes compartidos"
      description="Trayectos, mapa esquemático y solicitudes de plaza. TODO: portar ViajesView y ViajesMap desde campushub-tech usando el cliente Orval."
      icon={<CarFront className="w-5 h-5" />}
    />
  );
}
