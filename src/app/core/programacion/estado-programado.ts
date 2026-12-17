import { claveDiaLaPaz, fechaLaPaz, horaLaPaz, tiempoRestante } from './zona-horaria'

// Lo común del estado 'programado' en las tres familias de destino (Meta,
// notas, columnas): mismo nombre, mismo reloj, mismo tono info.
export const ETIQUETA_PROGRAMADO = 'Programado'
export const ICONO_PROGRAMADO = 'clock'
export const CLASE_BADGE_PROGRAMADO = 'bg-info-subtle text-info'

export function detalleProgramado(iso: string | undefined, ahora: Date = new Date()): string {
  if (!iso) return ''
  const hora = horaLaPaz(iso)
  if (claveDiaLaPaz(iso) !== claveDiaLaPaz(ahora)) return `${fechaLaPaz(iso)} ${hora}`
  const restante = tiempoRestante(iso, ahora)
  return restante ? `${hora} · ${restante}` : hora
}
