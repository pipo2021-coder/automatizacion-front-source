import { claveDiaLaPaz, fechaLaPaz, horaLaPaz, hoyLaPaz, redondearArriba5, sumarDias, sumarMinutosHora } from './zona-horaria'

/** Ventana de programación: ISO 8601 con offset (-04:00). */
export interface Ventana {
  inicio: string
  fin: string
}

const MARGEN_INICIO_MS = 2 * 60_000
const MAX_DIAS_MS = 60 * 24 * 3600_000
const MIN_MS_POR_DESTINO = 20_000

// Mismas reglas que el backend (brief §3.1). No reemplaza su validación: un
// 400 del servidor se muestra tal cual. Esto solo evita un viaje obvio.
export function validarVentana(v: Ventana, cantidad: number, permiteHoraExacta: boolean, ahora: Date = new Date()): string | null {
  const inicio = Date.parse(v.inicio)
  const fin = Date.parse(v.fin)
  if (isNaN(inicio) || isNaN(fin)) return 'Elige fecha y hora.'
  if (inicio < ahora.getTime() + MARGEN_INICIO_MS) return 'La hora de inicio tiene que ser al menos 2 minutos desde ahora.'
  if (fin < inicio) return 'La hora "Hasta" no puede ser anterior a "Desde".'
  if (fin > ahora.getTime() + MAX_DIAS_MS) return 'No se puede programar a más de 60 días.'

  if (fin === inicio) {
    if (cantidad > 1 && !permiteHoraExacta) return `Con ${cantidad} destinos necesitas una ventana (Desde y Hasta distintos).`
    return null
  }

  if ((fin - inicio) / Math.max(cantidad, 1) < MIN_MS_POR_DESTINO) {
    const finMinimo = Math.ceil((inicio + cantidad * MIN_MS_POR_DESTINO) / 60_000) * 60_000
    return `La ventana es muy corta para ${cantidad} destinos: extiende "Hasta" al menos a las ${horaLaPaz(new Date(finMinimo))}.`
  }
  return null
}

function etiquetaMomento(iso: string, referencia: string): string {
  return claveDiaLaPaz(iso) === claveDiaLaPaz(referencia) ? horaLaPaz(iso) : `${fechaLaPaz(iso)} ${horaLaPaz(iso)}`
}

export function textoVentana(v: Ventana, cantidad: number): string {
  const hi = horaLaPaz(v.inicio)
  if (Date.parse(v.inicio) === Date.parse(v.fin)) {
    return cantidad === 1 ? `Se publicará a las ${hi}` : `Se publicarán ${cantidad} destinos a las ${hi}`
  }
  const hf = etiquetaMomento(v.fin, v.inicio)
  if (cantidad === 1) return `Se publicará en un momento al azar entre ${hi} y ${hf}`

  const intervalo = (Date.parse(v.fin) - Date.parse(v.inicio)) / cantidad
  const cada = intervalo >= 60_000 ? `~${Math.round(intervalo / 60_000)} min` : `~${Math.round(intervalo / 1000)} s`
  return `Se publicarán ${cantidad} destinos entre ${hi} y ${hf}, uno cada ${cada}`
}

export interface Atajo {
  etiqueta: string
  fecha: string
  desde: string
  hasta: string
}

export function atajos(ahora: Date = new Date()): Atajo[] {
  const enUnaHora = new Date(redondearArriba5(ahora.getTime() + 3600_000))
  const desde = horaLaPaz(enUnaHora)
  const lista: Atajo[] = [{ etiqueta: 'En 1 hora', fecha: claveDiaLaPaz(enUnaHora), desde, hasta: sumarMinutosHora(desde, 120) }]

  const hoy = hoyLaPaz(ahora)
  // Hasta las 17:55 todavía entra el margen de 2 min antes de las 18:00.
  if (horaLaPaz(ahora) <= '17:55') lista.push({ etiqueta: 'Hoy 18–21', fecha: hoy, desde: '18:00', hasta: '21:00' })
  lista.push({ etiqueta: 'Mañana 8–12', fecha: sumarDias(hoy, 1), desde: '08:00', hasta: '12:00' })
  return lista
}
