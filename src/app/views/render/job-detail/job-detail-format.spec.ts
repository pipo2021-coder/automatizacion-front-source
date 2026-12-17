import { agruparPorPagina } from './job-detail-format'

describe('job-detail-format', () => {
  describe('agruparPorPagina', () => {
    it('agrupa 2 renders de la misma página bajo un solo grupo', () => {
      const renders = [
        { _id: 'r1', pagina_id: 'p1' },
        { _id: 'r2', pagina_id: 'p1' },
      ]

      const grupos = agruparPorPagina(renders)

      expect(grupos.length).toBe(1)
      expect(grupos[0].paginaId).toBe('p1')
      expect(grupos[0].renders).toEqual(renders)
    })

    it('preserva el orden de primera aparición de cada página', () => {
      const renders = [
        { _id: 'r1', pagina_id: 'p2' },
        { _id: 'r2', pagina_id: 'p1' },
        { _id: 'r3', pagina_id: 'p2' },
      ]

      const grupos = agruparPorPagina(renders)

      expect(grupos.map((g) => g.paginaId)).toEqual(['p2', 'p1'])
      expect(grupos[0].renders.map((r) => r._id)).toEqual(['r1', 'r3'])
    })

    it('no mezcla renders de páginas distintas', () => {
      const renders = [
        { _id: 'r1', pagina_id: 'p1' },
        { _id: 'r2', pagina_id: 'p2' },
      ]

      const grupos = agruparPorPagina(renders)

      expect(grupos.length).toBe(2)
    })

    it('devuelve un array vacío para un array vacío', () => {
      expect(agruparPorPagina([])).toEqual([])
    })
  })
})
