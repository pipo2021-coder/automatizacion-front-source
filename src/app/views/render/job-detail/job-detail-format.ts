export function agruparPorPagina<T extends { pagina_id: string }>(
  renders: T[]
): { paginaId: string; renders: T[] }[] {
  const grupos = new Map<string, T[]>()
  for (const render of renders) {
    const existente = grupos.get(render.pagina_id)
    if (existente) {
      existente.push(render)
    } else {
      grupos.set(render.pagina_id, [render])
    }
  }
  return [...grupos.entries()].map(([paginaId, renders]) => ({ paginaId, renders }))
}
