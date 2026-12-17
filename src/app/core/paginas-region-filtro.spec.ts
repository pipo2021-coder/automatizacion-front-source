import { aplicarCambioDeRegiones, diffRegiones, filtrarPorRegiones, regionesDisponiblesDe } from './paginas-region-filtro'

const paginas = [
  { _id: 'a', region: 'La Paz' },
  { _id: 'b', region: 'El Alto' },
  { _id: 'c', region: 'La Paz' },
  { _id: 'd', region: 'Cochabamba' },
  { _id: 'e' },
]

describe('paginas-region-filtro', () => {
  describe('regionesDisponiblesDe', () => {
    it('devuelve las regiones únicas ordenadas, ignorando las páginas sin región', () => {
      expect(regionesDisponiblesDe(paginas)).toEqual(['Cochabamba', 'El Alto', 'La Paz'])
    })

    it('devuelve vacío si ninguna página tiene región', () => {
      expect(regionesDisponiblesDe([{ _id: 'x' }, { _id: 'y' }])).toEqual([])
    })
  })

  describe('filtrarPorRegiones', () => {
    it('sin regiones elegidas devuelve todas las páginas', () => {
      expect(filtrarPorRegiones(paginas, new Set())).toEqual(paginas)
    })

    it('con una región devuelve solo las de esa región', () => {
      expect(filtrarPorRegiones(paginas, new Set(['La Paz'])).map((p) => p._id)).toEqual(['a', 'c'])
    })

    it('acumula regiones (OR, no AND)', () => {
      expect(filtrarPorRegiones(paginas, new Set(['La Paz', 'El Alto'])).map((p) => p._id)).toEqual(['a', 'b', 'c'])
    })

    it('excluye páginas sin región cuando hay un filtro activo', () => {
      expect(filtrarPorRegiones(paginas, new Set(['La Paz'])).some((p) => p._id === 'e')).toBe(false)
    })
  })

  describe('diffRegiones', () => {
    it('detecta la región agregada', () => {
      expect(diffRegiones(new Set(['La Paz']), new Set(['La Paz', 'El Alto']))).toEqual({ agregadas: ['El Alto'], quitadas: [] })
    })

    it('detecta la región quitada', () => {
      expect(diffRegiones(new Set(['La Paz', 'El Alto']), new Set(['El Alto']))).toEqual({ agregadas: [], quitadas: ['La Paz'] })
    })

    it('sin cambios devuelve listas vacías', () => {
      expect(diffRegiones(new Set(['La Paz']), new Set(['La Paz']))).toEqual({ agregadas: [], quitadas: [] })
    })
  })

  describe('aplicarCambioDeRegiones', () => {
    it('sumar una región agrega sus páginas a la selección previa', () => {
      const resultado = aplicarCambioDeRegiones({
        seleccionActual: new Set(['a', 'c']),
        paginasVisibles: paginas,
        todasLasPaginas: paginas,
        agregadas: ['El Alto'],
        quitadas: [],
      })
      expect([...resultado].sort()).toEqual(['a', 'b', 'c'])
    })

    it('quitar una región saca solo sus páginas y deja el resto', () => {
      const resultado = aplicarCambioDeRegiones({
        seleccionActual: new Set(['a', 'b', 'c']),
        paginasVisibles: paginas,
        todasLasPaginas: paginas,
        agregadas: [],
        quitadas: ['La Paz'],
      })
      expect([...resultado]).toEqual(['b'])
    })

    it('respeta una página destildada a mano de una región que ya estaba activa', () => {
      const resultado = aplicarCambioDeRegiones({
        seleccionActual: new Set(['a']), // 'c' (La Paz) lo destildó el usuario
        paginasVisibles: paginas,
        todasLasPaginas: paginas,
        agregadas: ['El Alto'],
        quitadas: [],
      })
      expect([...resultado].sort()).toEqual(['a', 'b'])
    })

    it('solo agrega páginas visibles — una oculta por otro filtro no entra', () => {
      const visibles = paginas.filter((p) => p._id !== 'c') // 'c' oculta por el filtro de formato
      const resultado = aplicarCambioDeRegiones({
        seleccionActual: new Set(),
        paginasVisibles: visibles,
        todasLasPaginas: paginas,
        agregadas: ['La Paz'],
        quitadas: [],
      })
      expect([...resultado]).toEqual(['a'])
    })

    it('quita páginas aunque ya no estén visibles', () => {
      const resultado = aplicarCambioDeRegiones({
        seleccionActual: new Set(['a', 'b']),
        paginasVisibles: [], // el filtro ya las ocultó a todas
        todasLasPaginas: paginas,
        agregadas: [],
        quitadas: ['La Paz'],
      })
      expect([...resultado]).toEqual(['b'])
    })
  })
})
