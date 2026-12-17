// Filtro de páginas por región, acumulativo (multi-selección).
//
// Compartido por las 3 pantallas que eligen páginas: crear render,
// publicación directa y notas de prensa. Es el único filtro editorial que
// queda — línea editorial y público se sacaron por no usarse.
//
// Semántica: las regiones se SUMAN (OR). Sin ninguna región elegida se ven
// todas las páginas; con "La Paz" se ven las de La Paz; al sumar "El Alto"
// se ven las de ambas. Es distinto del filtro por formato de crear render,
// que sí es una restricción técnica y se combina con este con AND.

export interface PaginaFiltrable {
  _id: string
  region?: string
}

export function regionesDisponiblesDe(paginas: PaginaFiltrable[]): string[] {
  const valores = new Set(paginas.map((p) => p.region).filter((r): r is string => !!r))
  return [...valores].sort()
}

// Sin regiones elegidas no filtra nada (todas las páginas pasan). Una página
// sin `region` poblada solo aparece cuando no hay filtro activo — no hay
// forma de saber a qué región pertenece, así que no puede matchear ninguna.
export function filtrarPorRegiones<T extends PaginaFiltrable>(paginas: T[], regiones: Set<string>): T[] {
  if (regiones.size === 0) return paginas
  return paginas.filter((p) => !!p.region && regiones.has(p.region))
}

export function diffRegiones(previas: Set<string>, actuales: Set<string>): { agregadas: string[]; quitadas: string[] } {
  return {
    agregadas: [...actuales].filter((r) => !previas.has(r)),
    quitadas: [...previas].filter((r) => !actuales.has(r)),
  }
}

// Traduce un cambio de regiones a un cambio de selección de páginas, sin
// pisar lo que el usuario haya tildado/destildado a mano:
//   - sumar una región agrega solo las páginas visibles de esa región
//     (visibles = ya pasaron los demás filtros, ej. el de formato),
//   - sacar una región quita solo las páginas de esa región.
// El resto de la selección queda intacta.
export function aplicarCambioDeRegiones(params: {
  seleccionActual: Set<string>
  paginasVisibles: PaginaFiltrable[]
  todasLasPaginas: PaginaFiltrable[]
  agregadas: string[]
  quitadas: string[]
}): Set<string> {
  const { seleccionActual, paginasVisibles, todasLasPaginas, agregadas, quitadas } = params
  const siguiente = new Set(seleccionActual)

  const agregadasSet = new Set(agregadas)
  for (const pagina of paginasVisibles) {
    if (pagina.region && agregadasSet.has(pagina.region)) siguiente.add(pagina._id)
  }

  const quitadasSet = new Set(quitadas)
  for (const pagina of todasLasPaginas) {
    if (pagina.region && quitadasSet.has(pagina.region)) siguiente.delete(pagina._id)
  }

  return siguiente
}
