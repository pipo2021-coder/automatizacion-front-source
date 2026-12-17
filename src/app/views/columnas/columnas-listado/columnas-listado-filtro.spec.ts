import { ColumnaResumen } from '@/app/types'
import { filtrarColumnas, segmentosDeProgreso, textoDeProgreso } from './columnas-listado-filtro'

describe('columnas-listado-filtro', () => {
  const columna = (overrides: Partial<ColumnaResumen> = {}): ColumnaResumen => ({
    _id: 'k1',
    titulo: 'Una ley que nadie leyó',
    columnista_id: 'c1',
    paginas_ids: ['p1', 'p2'],
    createdAt: '2026-08-14T00:00:00.000Z',
    ...overrides,
  })

  const nombres = new Map([
    ['c1', 'Ana Pérez'],
    ['c2', 'Luis Quispe'],
  ])

  describe('filtrarColumnas', () => {
    it('sin texto devuelve todo', () => {
      const columnas = [columna(), columna({ _id: 'k2' })]
      expect(filtrarColumnas(columnas, '', nombres).length).toBe(2)
    })

    it('filtra por título, sin distinguir mayúsculas ni acentos', () => {
      const columnas = [columna(), columna({ _id: 'k2', titulo: 'Otro asunto' })]
      expect(filtrarColumnas(columnas, 'LEY', nombres).map((c) => c._id)).toEqual(['k1'])
      expect(filtrarColumnas(columnas, 'leyo', nombres).map((c) => c._id)).toEqual(['k1'])
    })

    it('filtra por nombre del columnista', () => {
      const columnas = [columna(), columna({ _id: 'k2', columnista_id: 'c2' })]
      expect(filtrarColumnas(columnas, 'quispe', nombres).map((c) => c._id)).toEqual(['k2'])
    })
  })

  describe('segmentosDeProgreso', () => {
    it('devuelve un segmento por estado con conteo, en porcentaje del total', () => {
      const segmentos = segmentosDeProgreso({ publicado: 3, error: 1 })

      expect(segmentos.length).toBe(2)
      expect(segmentos[0]).toEqual({ estado: 'publicado', cantidad: 3, porcentaje: 75 })
      expect(segmentos[1]).toEqual({ estado: 'error', cantidad: 1, porcentaje: 25 })
    })

    it('omite los estados en cero', () => {
      expect(segmentosDeProgreso({ publicado: 2, error: 0 }).map((s) => s.estado)).toEqual(['publicado'])
    })

    it('sin resumen no inventa progreso', () => {
      expect(segmentosDeProgreso(undefined)).toEqual([])
      expect(segmentosDeProgreso({})).toEqual([])
    })

    it('incluye programado en el orden de pintado', () => {
      expect(segmentosDeProgreso({ publicado: 1, programado: 3 }).map((s) => s.estado)).toEqual(['publicado', 'programado'])
    })
  })

  describe('textoDeProgreso', () => {
    it('resume el caso completo', () => {
      expect(textoDeProgreso({ publicado: 4 }, 4)).toBe('4 de 4 publicadas')
    })

    it('nombra los errores aparte', () => {
      expect(textoDeProgreso({ publicado: 2, error: 1 }, 3)).toBe('2 de 3 publicadas · 1 con error')
    })

    it('cuenta lo que está en curso', () => {
      expect(textoDeProgreso({ pendiente: 1, publicando: 1, publicado: 1 }, 3)).toBe('1 de 3 publicadas · 2 en curso')
    })

    it('sin resumen cae al total de medios', () => {
      expect(textoDeProgreso(undefined, 3)).toBe('3 medios')
    })

    it('con un resumen vacío o de forma desconocida también cae al total de medios', () => {
      // Sin este corte, un resumen con otra forma pinta "0 de 0 publicadas",
      // que es peor que no decir nada.
      expect(textoDeProgreso({}, 3)).toBe('3 medios')
      expect(textoDeProgreso({ publicado: 0 }, 1)).toBe('1 medio')
    })

    it('cuenta lo programado aparte', () => {
      expect(textoDeProgreso({ publicado: 1, programado: 3 }, 4)).toBe('1 de 4 publicadas · 3 programadas')
    })
  })
})
