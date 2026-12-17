// Filtros client-side del listado de notas de prensa. El backend devuelve
// todas las notas del usuario en un solo GET, así que filtrar acá evita
// requests extra (mismo criterio que el listado de páginas del admin).

export type OrigenNota = 'usuario' | 'scraper'

export interface NotaFiltrable {
  titulo: string
  paginas_ids: string[]
  estado_general: 'procesando' | 'completo'
  categoria_slug: string
  destinos_resumen?: { programado?: number; pendiente: number; publicando: number; publicado: number; error: number }
  origen?: OrigenNota
  reescribir_ia?: boolean
}

// Quién creó la nota. El backend puede mandarlo explícito (`origen`) o no
// mandarlo: en ese caso se deduce de `reescribir_ia`, que solo es true en
// las notas creadas desde la UI (las del scraper no se reescriben). Si no
// hay ninguna de las dos señales devuelve null — "no sé", que la UI trata
// como un caso propio en vez de asumir un origen equivocado.
export function origenDeNota(nota: NotaFiltrable): OrigenNota | null {
  if (nota.origen) return nota.origen
  if (typeof nota.reescribir_ia === 'boolean') return nota.reescribir_ia ? 'usuario' : 'scraper'
  return null
}

// 'error' no es un estado_general del backend (una nota queda 'completo'
// aunque alguno de sus destinos haya fallado) — es un filtro derivado de
// destinos_resumen, para poder encontrar las que necesitan atención.
export interface FiltrosNotas {
  texto: string
  paginaId: string
  regiones: Set<string>
  estado: '' | 'procesando' | 'completo' | 'error'
  categoriaSlug: string
  origen: '' | OrigenNota
}

export const FILTROS_NOTAS_VACIOS: FiltrosNotas = {
  texto: '',
  paginaId: '',
  regiones: new Set(),
  estado: '',
  categoriaSlug: '',
  origen: '',
}

// Datos de las páginas que el filtro necesita, indexados por _id — el
// listado los arma una vez con el GET /paginas?modo=wordpress.
export interface DatosPagina {
  nombre: string
  region?: string
}

// Comparación tolerante a mayúsculas y tildes: buscar "publico" tiene que
// encontrar "Público", y "la paz" encontrar "La Paz".
export function normalizar(valor: string): string {
  return valor
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

// Todos los filtros activos se combinan con AND. Dentro del filtro de
// región, las regiones se suman con OR (una nota matchea si CUALQUIERA de
// sus páginas es de alguna de las regiones elegidas), igual que el filtro
// de páginas de crear render.
export function filtrarNotas<T extends NotaFiltrable>(notas: T[], filtros: FiltrosNotas, paginasPorId: Map<string, DatosPagina>): T[] {
  const texto = normalizar(filtros.texto)

  return notas.filter((nota) => {
    if (filtros.estado === 'error') {
      if (!nota.destinos_resumen?.error) return false
    } else if (filtros.estado && nota.estado_general !== filtros.estado) {
      return false
    }
    if (filtros.categoriaSlug && nota.categoria_slug !== filtros.categoriaSlug) return false
    if (filtros.origen && origenDeNota(nota) !== filtros.origen) return false
    if (filtros.paginaId && !nota.paginas_ids.includes(filtros.paginaId)) return false

    if (filtros.regiones.size) {
      const enRegion = nota.paginas_ids.some((id) => {
        const region = paginasPorId.get(id)?.region
        return !!region && filtros.regiones.has(region)
      })
      if (!enRegion) return false
    }

    // El texto busca en el título y en el nombre de las páginas destino —
    // así "El Alto" encuentra tanto una nota que lo menciona como las
    // publicadas en esa página.
    if (texto) {
      const enTitulo = normalizar(nota.titulo).includes(texto)
      const enPaginas = nota.paginas_ids.some((id) => {
        const nombre = paginasPorId.get(id)?.nombre
        return !!nombre && normalizar(nombre).includes(texto)
      })
      if (!enTitulo && !enPaginas) return false
    }

    return true
  })
}

export function hayFiltrosActivos(filtros: FiltrosNotas): boolean {
  return !!(filtros.texto.trim() || filtros.paginaId || filtros.regiones.size || filtros.estado || filtros.categoriaSlug || filtros.origen)
}
