import { HttpErrorResponse } from '@angular/common/http'

export const NO_DISPONIBLE = 'La programación todavía no está disponible en el servidor.'
export const CONFLICTO = 'El destino cambió mientras editabas. Se actualizó el listado.'

export type Conflicto = { conflicto: true }

export function esConflicto(x: unknown): x is Conflicto {
  return typeof x === 'object' && x !== null && (x as Conflicto).conflicto === true
}

// Brief §3.6. El 400 ya viene redactado en español (y trae el fin mínimo
// sugerido): se muestra tal cual, reescribirlo pierde el dato accionable.
export function mensajeErrorProgramacion(err: HttpErrorResponse): string {
  if (err.status === 400) {
    const m = err.error?.message
    return (Array.isArray(m) ? m.join(', ') : m) || 'La ventana no es válida.'
  }
  if (err.status === 404) return NO_DISPONIBLE
  if (err.status === 409) return CONFLICTO
  if (err.status === 403) return 'No tienes permiso para programar esto.'
  return 'No se pudo programar. Intenta de nuevo.'
}
