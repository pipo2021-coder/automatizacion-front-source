// Única fuente de cuentas de hora del front. Bolivia no tiene horario de
// verano: America/La_Paz es UTC-04:00 todo el año, así que el armado de ISO
// usa el offset fijo y el formateo usa Intl con la zona explícita — nunca
// la del navegador. Una cuenta de horas fuera de este archivo es un bug.

export const ZONA = 'America/La_Paz'
export const OFFSET = '-04:00'

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const formateador = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function partes(x: string | Date): Record<string, string> {
  const fecha = typeof x === 'string' ? new Date(x) : x
  const salida: Record<string, string> = {}
  for (const p of formateador.formatToParts(fecha)) salida[p.type] = p.value
  return salida
}

/** fecha 'YYYY-MM-DD' + hora 'HH:mm' leídas como hora de La Paz → ISO con offset. */
export function aIsoLaPaz(fecha: string, hora: string): string {
  return `${fecha}T${hora}:00${OFFSET}`
}

export function claveDiaLaPaz(x: string | Date): string {
  const p = partes(x)
  return `${p['year']}-${p['month']}-${p['day']}`
}

export function horaLaPaz(x: string | Date): string {
  const p = partes(x)
  return `${p['hour']}:${p['minute']}`
}

export function hoyLaPaz(ahora: Date = new Date()): string {
  return claveDiaLaPaz(ahora)
}

function aUtc(clave: string): Date {
  const [y, m, d] = clave.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function sumarDias(clave: string, n: number): string {
  const f = aUtc(clave)
  f.setUTCDate(f.getUTCDate() + n)
  return f.toISOString().slice(0, 10)
}

/** 0 = domingo … 6 = sábado, del día calendario (sin zona). */
export function diaDeSemana(clave: string): number {
  return aUtc(clave).getUTCDay()
}

export function fechaLaPaz(x: string | Date): string {
  const clave = claveDiaLaPaz(x)
  const [, m, d] = clave.split('-').map(Number)
  return `${DIAS[diaDeSemana(clave)]} ${d} ${MESES[m - 1]}`
}

/**
 * Formatea una clave de día 'YYYY-MM-DD' (sin hora) como fechaLaPaz() lo
 * haría — ancla al mediodía de La Paz internamente para que el `new Date()`
 * intermedio nunca cruce medianoche a otro día calendario por el offset.
 * Reemplaza el `clave + 'T12:00:00-04:00'` inline que armaban las vistas.
 */
export function fechaDeClave(clave: string): string {
  return fechaLaPaz(`${clave}T12:00:00${OFFSET}`)
}

export function sumarMinutosHora(hora: string, minutos: number): string {
  const [h, m] = hora.split(':').map(Number)
  const total = (((h * 60 + m + minutos) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const CINCO_MIN = 5 * 60_000
export function redondearArriba5(ms: number): number {
  return Math.ceil(ms / CINCO_MIN) * CINCO_MIN
}

export function tiempoRestante(iso: string, ahora: Date = new Date()): string | null {
  const diff = Date.parse(iso) - ahora.getTime()
  if (diff <= 0) return null
  if (diff < 60_000) return 'en menos de 1 min'
  const minutos = Math.round(diff / 60_000)
  if (minutos < 60) return `en ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) {
    const resto = minutos % 60
    return resto ? `en ${horas} h ${resto} min` : `en ${horas} h`
  }
  const dias = Math.floor(horas / 24)
  return dias === 1 ? 'en 1 día' : `en ${dias} días`
}
