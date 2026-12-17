export type EstadoUsuario = 'esperando-correo' | 'pendiente' | 'rechazado' | 'activo' | 'desactivado'

// Puramente derivado de los 3 booleans del backend — no es un campo nuevo
// (brief sección 3, "Chip de estado").
export function estadoUsuario(u: { email_confirmado: boolean; aprobado: boolean; activo: boolean }): EstadoUsuario {
  if (!u.email_confirmado) return 'esperando-correo'
  if (!u.aprobado && u.activo) return 'pendiente'
  if (!u.aprobado && !u.activo) return 'rechazado'
  if (u.aprobado && u.activo) return 'activo'
  return 'desactivado' // aprobado && !activo
}

export const ESTADO_USUARIO_LABEL: Record<EstadoUsuario, string> = {
  'esperando-correo': 'Esperando confirmar correo',
  pendiente: 'Pendiente de aprobación',
  rechazado: 'Rechazado',
  activo: 'Activo',
  desactivado: 'Desactivado',
}

// Color por significado, mismo criterio que dashboard-format.ts.
export const ESTADO_USUARIO_CLASE: Record<EstadoUsuario, string> = {
  'esperando-correo': 'bg-secondary-subtle text-secondary',
  pendiente: 'bg-warning-subtle text-warning',
  rechazado: 'bg-danger-subtle text-danger',
  activo: 'bg-success-subtle text-success',
  desactivado: 'bg-danger-subtle text-danger',
}
