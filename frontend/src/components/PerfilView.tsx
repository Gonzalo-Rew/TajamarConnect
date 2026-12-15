import { UserRound } from 'lucide-react';
import { FeaturePlaceholder } from './FeaturePlaceholder';

export function PerfilView() {
  return (
    <FeaturePlaceholder
      title="Mi perfil"
      description="Datos del curso, contadores y edición de observaciones/vehículo. TODO: conectar perfilGet y perfilUpdate."
      icon={<UserRound className="w-5 h-5" />}
    />
  );
}
