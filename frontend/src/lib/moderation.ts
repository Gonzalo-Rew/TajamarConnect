export function canModerate(role?: string): boolean {
  return ['ADMINISTRADOR', 'PROFESOR'].includes(role?.trim().toUpperCase() ?? '');
}
