import { ColumnaResumen, DestinoColumna, DestinosColumnaResumen } from '@/app/types'

export type SegmentoProgreso = {
  estado: DestinoColumna['estado']
  cantidad: number
  porcentaje: number
}

// Orden de pintado de la barra: lo terminado primero, lo que falta después.
const ORDEN: DestinoColumna['estado'][] = ['publicado', 'publicando', 'pendiente', 'programado', 'error', 'despublicado']

// Normaliza para buscar: sin mayúsculas y sin acentos, porque nadie escribe
// "leyó" en un buscador.
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function filtrarColumnas(columnas: ColumnaResumen[], texto: string, nombrePorColumnista: Map<string, string>): ColumnaResumen[] {
  const busqueda = normalizar(texto.trim())
  if (!busqueda) return columnas

  return columnas.filter((c) => {
    const nombre = nombrePorColumnista.get(c.columnista_id) ?? ''
    return normalizar(c.titulo).includes(busqueda) || normalizar(nombre).includes(busqueda)
  })
}

/**
 * Segmentos de la barra de progreso de una fila, a partir de
 * `destinos_resumen`.
 *
 * Si el resumen no vino (el backend todavía no confirmó su forma, ver
 * docs/backend-request-columnas-opinion-frontend.md), devuelve vacío: la fila
 * muestra el conteo de medios y no se inventa un progreso que no se sabe.
 */
export function segmentosDeProgreso(resumen: DestinosColumnaResumen | undefined): SegmentoProgreso[] {
  if (!resumen) return []

  const total = ORDEN.reduce((suma, estado) => suma + (resumen[estado] ?? 0), 0)
  if (total === 0) return []

  return ORDEN.filter((estado) => (resumen[estado] ?? 0) > 0).map((estado) => {
    const cantidad = resumen[estado] ?? 0
    return { estado, cantidad, porcentaje: (cantidad / total) * 100 }
  })
}

export function textoDeProgreso(resumen: DestinosColumnaResumen | undefined, totalPaginas: number): string {
  const soloElConteo = `${totalPaginas} ${totalPaginas === 1 ? 'medio' : 'medios'}`
  if (!resumen) return soloElConteo

  const publicado = resumen.publicado ?? 0
  const error = resumen.error ?? 0
  const enCurso = (resumen.pendiente ?? 0) + (resumen.publicando ?? 0)
  const programado = resumen.programado ?? 0
  const total = publicado + error + enCurso + programado + (resumen.despublicado ?? 0)

  // El resumen vino con una forma que no reconocemos (su contrato todavía no
  // está confirmado, ver docs/backend-request-columnas-opinion-frontend.md):
  // se cae al conteo de medios en vez de afirmar "0 de 0 publicadas".
  if (total === 0) return soloElConteo

  const partes = [`${publicado} de ${total} publicadas`]
  if (error > 0) partes.push(`${error} con error`)
  if (enCurso > 0) partes.push(`${enCurso} en curso`)
  if (programado > 0) partes.push(`${programado} ${programado === 1 ? 'programada' : 'programadas'}`)
  return partes.join(' · ')
}
