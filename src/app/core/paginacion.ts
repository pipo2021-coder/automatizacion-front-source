// Paginación client-side de los listados. El backend devuelve la colección
// entera en un solo GET (ninguno de /trabajos, /notas-prensa ni
// /publicaciones/resumen acepta page/limit hoy), así que esto NO acelera la
// descarga — reduce el costo de renderizar cientos de filas y, sobre todo,
// evita disparar los pedidos de imagen (avatares de página) de todas las
// filas a la vez. El fetch en sí solo lo arregla paginar en el backend, ver
// docs/backend-request-paginacion-listados.md.

export const TAMANO_PAGINA = 15

export function paginar<T>(items: T[], pagina: number, tamano: number = TAMANO_PAGINA): T[] {
  const inicio = (pagina - 1) * tamano
  return items.slice(inicio, inicio + tamano)
}

// Corrige la página cuando la colección se achica (por un filtro nuevo o
// por recargar con menos items): si la página actual quedó más allá del
// final, vuelve a la última con contenido. Nunca devuelve menos que 1.
export function paginaValida(pagina: number, total: number, tamano: number = TAMANO_PAGINA): number {
  const ultima = Math.max(1, Math.ceil(total / tamano))
  return Math.min(Math.max(1, pagina), ultima)
}

// Texto "1-15 de 42" para el componente de paginación del theme.
export function rangoTexto(pagina: number, total: number, tamano: number = TAMANO_PAGINA): string {
  if (total === 0) return '0'
  const desde = (pagina - 1) * tamano + 1
  const hasta = Math.min(pagina * tamano, total)
  return `${desde}-${hasta} de ${total}`
}
