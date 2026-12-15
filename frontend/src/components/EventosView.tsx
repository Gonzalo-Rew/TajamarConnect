import { CalendarDays } from 'lucide-react';
import { FeaturePlaceholder } from './FeaturePlaceholder';

interface EventosViewProps {
  onNavigateToRides: (idEvento?: number) => void;
}

export function EventosView(_props: EventosViewProps) {
  return (
    <FeaturePlaceholder
      title="Eventos y hackathons"
      description="Calendario, listado, asistencia y equipos de hackathon. La implementación llega en la feature eventos."
      icon={<CalendarDays className="w-5 h-5" />}
    />
  );
}
