import { construirCambiosColumna, cuerpoTieneTexto } from './columna-crear-format'

describe('columna-crear-format', () => {
  describe('construirCambiosColumna', () => {
    const guardados = {
      columnistaId: 'c1',
      titulo: 'Título original',
      cuerpoHtml: '<p>Original</p>',
      extracto: '',
    }

    it('sin cambios no manda nada', () => {
      expect(construirCambiosColumna({ ...guardados }, guardados)).toEqual({})
    })

    it('manda solo el campo que cambió', () => {
      expect(construirCambiosColumna({ ...guardados, titulo: 'Otro' }, guardados)).toEqual({ titulo: 'Otro' })
    })

    it('manda varios campos cuando cambian juntos', () => {
      const cambios = construirCambiosColumna({ ...guardados, cuerpoHtml: '<p>Nuevo</p>', extracto: 'Bajada' }, guardados)
      expect(cambios).toEqual({ cuerpo_html: '<p>Nuevo</p>', extracto: 'Bajada' })
    })

    it('permite cambiar de columnista', () => {
      expect(construirCambiosColumna({ ...guardados, columnistaId: 'c2' }, guardados)).toEqual({ columnista_id: 'c2' })
    })

    it('nunca incluye paginas_ids: el PATCH no los acepta', () => {
      const cambios = construirCambiosColumna({ ...guardados, titulo: 'Otro' }, guardados)
      expect(Object.keys(cambios)).not.toContain('paginas_ids')
    })
  })

  describe('cuerpoTieneTexto', () => {
    it('reconoce el vacío que deja Quill', () => {
      expect(cuerpoTieneTexto('')).toBe(false)
      expect(cuerpoTieneTexto('<p><br></p>')).toBe(false)
      expect(cuerpoTieneTexto('<p>   </p>')).toBe(false)
    })

    it('reconoce contenido real', () => {
      expect(cuerpoTieneTexto('<p>Algo</p>')).toBe(true)
      expect(cuerpoTieneTexto('<h2>Solo un título</h2>')).toBe(true)
    })
  })
})
