import { CLASE_BADGE_PROGRAMADO } from '@/app/core/programacion/estado-programado'
import { DestinoEstado, RenderJobEstado } from '@/app/types'

// Exhaustivo sobre RenderJobEstado a propósito, sin `default` — si se
// agrega un estado nuevo al tipo, esto deja de compilar hasta que se
// decida su color (ver sección 7 del spec: color por significado, no
// identidad arbitraria).
export function claseEstado(estado: RenderJobEstado): string {
  switch (estado) {
    case 'pendiente':
      return 'bg-secondary-subtle text-secondary'
    case 'renderizando':
      return 'bg-warning-subtle text-warning'
    case 'listo':
      return 'bg-info-subtle text-info'
    case 'error':
      return 'bg-danger-subtle text-danger'
    case 'aceptado':
    case 'guardado':
      return 'bg-success-subtle text-success'
    case 'descartado':
      return 'bg-light text-muted'
  }
}

// Mismo criterio de "color por significado" que claseEstado — exhaustivo
// sobre DestinoEstado a propósito, sin `default`. borrador/pendiente
// comparten tono (ninguno arrancó a publicarse todavía).
export function claseEstadoDestino(estado: DestinoEstado): string {
  switch (estado) {
    case 'borrador':
    case 'pendiente':
      return 'bg-secondary-subtle text-secondary'
    case 'programado':
      return CLASE_BADGE_PROGRAMADO
    case 'publicando':
      return 'bg-warning-subtle text-warning'
    case 'publicado':
      return 'bg-success-subtle text-success'
    case 'error':
      return 'bg-danger-subtle text-danger'
  }
}

// null (sin datos suficientes) se muestra como — , nunca como 0% — un 0
// real (tasa de éxito genuinamente 0) sí se formatea como "0.0%".
export function formatoPorcentaje(valor: number | null): string {
  if (valor === null) return '—'
  return `${valor.toFixed(1)}%`
}

// Mismo criterio: null → —, un 0 real (ej. cola vacía en 0ms) → "0:00".
export function formatoDuracionMs(ms: number | null): string {
  if (ms === null) return '—'
  const totalSegundos = Math.round(ms / 1000)
  const minutos = Math.floor(totalSegundos / 60)
  const segundos = totalSegundos % 60
  return `${minutos}:${segundos.toString().padStart(2, '0')}`
}

export function claseSeveridadFormatosCompletos(formatosCompletos: '0' | '1' | '2' | '3'): string {
  if (formatosCompletos === '0') return 'bg-danger-subtle text-danger'
  if (formatosCompletos === '3') return 'bg-success-subtle text-success'
  return 'bg-warning-subtle text-warning'
}
