import { DatosPagina, FILTROS_NOTAS_VACIOS, FiltrosNotas, filtrarNotas, hayFiltrosActivos, normalizar, origenDeNota } from './notas-prensa-listado-filtro'

const paginasPorId = new Map<string, DatosPagina>([
  ['p1', { nombre: 'Radar Illimani', region: 'La Paz' }],
  ['p2', { nombre: 'Alteño Alerta', region: 'El Alto' }],
  ['p3', { nombre: 'Valle Informa', region: 'Cochabamba' }],
  ['p4', { nombre: 'Sin Región' }],
])

const resumen = (publicado: number, error = 0) => ({ pendiente: 0, publicando: 0, publicado, error })

const notas = [
  { titulo: 'Bloqueo en la ceja', paginas_ids: ['p2'], estado_general: 'completo' as const, categoria_slug: 'sociedad', destinos_resumen: resumen(1) },
  { titulo: 'Presupuesto municipal', paginas_ids: ['p1', 'p3'], estado_general: 'procesando' as const, categoria_slug: 'politica' },
  {
    titulo: 'Fiesta del Gran Poder',
    paginas_ids: ['p1', 'p2'],
    estado_general: 'completo' as const,
    categoria_slug: 'cultura',
    destinos_resumen: resumen(1, 1),
  },
  { titulo: 'Nota huérfana', paginas_ids: ['p4'], estado_general: 'completo' as const, categoria_slug: 'sociedad' },
]

function filtros(cambios: Partial<FiltrosNotas> = {}): FiltrosNotas {
  return { ...FILTROS_NOTAS_VACIOS, regiones: new Set(), ...cambios }
}

describe('notas-prensa-listado-filtro', () => {
  describe('normalizar', () => {
    it('saca mayúsculas y tildes', () => {
      expect(normalizar('  Público ')).toBe('publico')
    })
  })

  describe('filtrarNotas', () => {
    it('sin filtros devuelve todas', () => {
      expect(filtrarNotas(notas, filtros(), paginasPorId).length).toBe(4)
    })

    it('filtra por estado', () => {
      expect(filtrarNotas(notas, filtros({ estado: 'procesando' }), paginasPorId).map((n) => n.titulo)).toEqual(['Presupuesto municipal'])
    })

    it('el estado "error" filtra por destinos_resumen, no por estado_general', () => {
      const resultado = filtrarNotas(notas, filtros({ estado: 'error' }), paginasPorId)
      expect(resultado.map((n) => n.titulo)).toEqual(['Fiesta del Gran Poder'])
    })

    it('el estado "error" excluye las notas sin destinos_resumen', () => {
      const resultado = filtrarNotas(notas, filtros({ estado: 'error' }), paginasPorId)
      expect(resultado.some((n) => n.titulo === 'Nota huérfana')).toBe(false)
    })

    it('filtra por categoría', () => {
      expect(filtrarNotas(notas, filtros({ categoriaSlug: 'sociedad' }), paginasPorId).length).toBe(2)
    })

    it('filtra por página', () => {
      expect(filtrarNotas(notas, filtros({ paginaId: 'p2' }), paginasPorId).map((n) => n.titulo)).toEqual([
        'Bloqueo en la ceja',
        'Fiesta del Gran Poder',
      ])
    })

    it('filtra por región y acumula regiones con OR', () => {
      expect(filtrarNotas(notas, filtros({ regiones: new Set(['Cochabamba']) }), paginasPorId).map((n) => n.titulo)).toEqual([
        'Presupuesto municipal',
      ])
      expect(filtrarNotas(notas, filtros({ regiones: new Set(['El Alto', 'Cochabamba']) }), paginasPorId).length).toBe(3)
    })

    it('excluye notas cuyas páginas no tienen región cuando el filtro de región está activo', () => {
      const resultado = filtrarNotas(notas, filtros({ regiones: new Set(['La Paz']) }), paginasPorId)
      expect(resultado.some((n) => n.titulo === 'Nota huérfana')).toBe(false)
    })

    it('busca por título ignorando tildes y mayúsculas', () => {
      expect(filtrarNotas(notas, filtros({ texto: 'HUERFANA' }), paginasPorId).map((n) => n.titulo)).toEqual(['Nota huérfana'])
    })

    it('busca también por nombre de página destino', () => {
      expect(filtrarNotas(notas, filtros({ texto: 'alteno' }), paginasPorId).map((n) => n.titulo)).toEqual([
        'Bloqueo en la ceja',
        'Fiesta del Gran Poder',
      ])
    })

    it('combina filtros distintos con AND', () => {
      const resultado = filtrarNotas(notas, filtros({ regiones: new Set(['La Paz']), estado: 'completo' }), paginasPorId)
      expect(resultado.map((n) => n.titulo)).toEqual(['Fiesta del Gran Poder'])
    })

    it('devuelve vacío si nada matchea', () => {
      expect(filtrarNotas(notas, filtros({ texto: 'no existe' }), paginasPorId)).toEqual([])
    })
  })

  describe('origenDeNota', () => {
    const base = { titulo: 't', paginas_ids: [], estado_general: 'completo' as const, categoria_slug: 'mundo' }

    it('usa el campo origen cuando el backend lo manda', () => {
      expect(origenDeNota({ ...base, origen: 'scraper' })).toBe('scraper')
      expect(origenDeNota({ ...base, origen: 'usuario' })).toBe('usuario')
    })

    it('deduce del flag de reescritura IA cuando no hay campo origen', () => {
      expect(origenDeNota({ ...base, reescribir_ia: true })).toBe('usuario')
      expect(origenDeNota({ ...base, reescribir_ia: false })).toBe('scraper')
    })

    it('el campo origen gana sobre la deducción', () => {
      expect(origenDeNota({ ...base, origen: 'scraper', reescribir_ia: true })).toBe('scraper')
    })

    it('sin ninguna señal devuelve null en vez de adivinar', () => {
      expect(origenDeNota(base)).toBeNull()
    })
  })

  describe('filtrarNotas por origen', () => {
    const conOrigen = [
      { titulo: 'Manual', paginas_ids: ['p1'], estado_general: 'completo' as const, categoria_slug: 'mundo', origen: 'usuario' as const },
      { titulo: 'Del scraper', paginas_ids: ['p1'], estado_general: 'completo' as const, categoria_slug: 'mundo', origen: 'scraper' as const },
      { titulo: 'Sin dato', paginas_ids: ['p1'], estado_general: 'completo' as const, categoria_slug: 'mundo' },
    ]

    it('filtra las manuales', () => {
      expect(filtrarNotas(conOrigen, filtros({ origen: 'usuario' }), paginasPorId).map((n) => n.titulo)).toEqual(['Manual'])
    })

    it('filtra las del scraper', () => {
      expect(filtrarNotas(conOrigen, filtros({ origen: 'scraper' }), paginasPorId).map((n) => n.titulo)).toEqual(['Del scraper'])
    })

    it('las de origen desconocido no entran en ninguno de los dos filtros', () => {
      const usuario = filtrarNotas(conOrigen, filtros({ origen: 'usuario' }), paginasPorId)
      const scraper = filtrarNotas(conOrigen, filtros({ origen: 'scraper' }), paginasPorId)
      expect([...usuario, ...scraper].some((n) => n.titulo === 'Sin dato')).toBe(false)
    })

    it('sin filtro de origen aparecen todas, incluidas las desconocidas', () => {
      expect(filtrarNotas(conOrigen, filtros(), paginasPorId).length).toBe(3)
    })
  })

  describe('hayFiltrosActivos', () => {
    it('es falso sin filtros', () => {
      expect(hayFiltrosActivos(filtros())).toBe(false)
    })

    it('es verdadero con cualquier filtro puesto', () => {
      expect(hayFiltrosActivos(filtros({ texto: '  ' }))).toBe(false)
      expect(hayFiltrosActivos(filtros({ texto: 'algo' }))).toBe(true)
      expect(hayFiltrosActivos(filtros({ paginaId: 'p1' }))).toBe(true)
      expect(hayFiltrosActivos(filtros({ regiones: new Set(['La Paz']) }))).toBe(true)
      expect(hayFiltrosActivos(filtros({ estado: 'completo' }))).toBe(true)
      expect(hayFiltrosActivos(filtros({ categoriaSlug: 'cultura' }))).toBe(true)
      expect(hayFiltrosActivos(filtros({ origen: 'scraper' }))).toBe(true)
    })
  })
})
