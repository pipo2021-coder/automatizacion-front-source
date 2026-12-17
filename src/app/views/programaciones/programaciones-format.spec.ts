import { ItemProgramado } from '@/app/types'
import { agruparDia, diasConProgramadas, grillaMes, lunesDe, rutaPadre, semana } from './programaciones-format'

const item = (o: Partial<ItemProgramado>): ItemProgramado => ({
  tipo: 'nota_prensa', destinoId: 'd', padreId: 'n1', titulo: 'Nota X', paginaId: 'p', paginaNombre: 'Radar',
  plataforma: 'wordpress', programadoPara: '2026-09-23T22:00:00Z', programacionId: 'g1', ...o,
})

describe('programaciones-format', () => {
  it('lunesDe', () => {
    expect(lunesDe('2026-09-23')).toBe('2026-09-21')
    expect(lunesDe('2026-09-27')).toBe('2026-09-21') // domingo
    expect(lunesDe('2026-09-21')).toBe('2026-09-21')
  })

  it('semana da 7 días desde el lunes', () => {
    expect(semana('2026-09-21')).toEqual(['2026-09-21', '2026-09-22', '2026-09-23', '2026-09-24', '2026-09-25', '2026-09-26', '2026-09-27'])
  })

  it('grillaMes cubre semanas completas y da el rango en hora La Paz', () => {
    const g = grillaMes('2026-09-15') // septiembre 2026: 1 = martes, 30 = miércoles
    expect(g.mes).toBe('2026-09')
    expect(g.dias[0]).toBe('2026-08-31')
    expect(g.dias.at(-1)).toBe('2026-10-04')
    expect(g.dias.length % 7).toBe(0)
    expect(g.desde).toBe('2026-08-31T00:00:00-04:00')
    expect(g.hasta).toBe('2026-10-05T00:00:00-04:00')
  })

  it('agruparDia filtra por día La Paz y agrupa por programación', () => {
    const items = [
      item({ destinoId: 'a', programadoPara: '2026-09-23T22:40:00Z' }),
      item({ destinoId: 'b', programadoPara: '2026-09-23T22:10:00Z' }),
      item({ destinoId: 'c', programacionId: 'g2', tipo: 'meta', padreId: 't1', programadoPara: '2026-09-23T13:00:00Z' }),
      item({ destinoId: 'd', programadoPara: '2026-09-24T03:30:00Z' }), // 23:30 del 23 en La Paz
      item({ destinoId: 'e', programadoPara: '2026-09-24T04:30:00Z' }), // 00:30 del 24
    ]
    const grupos = agruparDia(items, '2026-09-23')
    expect(grupos.map((g) => g.programacionId)).toEqual(['g2', 'g1'])
    expect(grupos[1].items.map((i) => i.destinoId)).toEqual(['b', 'a', 'd'])
    expect(grupos[1].desde).toBe('2026-09-23T22:10:00Z')
    expect(grupos[1].hasta).toBe('2026-09-24T03:30:00Z')
  })

  it('diasConProgramadas', () => {
    expect([...diasConProgramadas([item({}), item({ programadoPara: '2026-09-24T04:30:00Z' })])].sort()).toEqual(['2026-09-23', '2026-09-24'])
  })

  it('rutaPadre por tipo', () => {
    expect(rutaPadre({ tipo: 'meta', padreId: 't1' })).toEqual(['/trabajos', 't1', 'publicar'])
    expect(rutaPadre({ tipo: 'nota_prensa', padreId: 'n1' })).toEqual(['/notas-prensa', 'n1'])
    expect(rutaPadre({ tipo: 'columna', padreId: 'c1' })).toEqual(['/columnas', 'c1'])
  })
})
