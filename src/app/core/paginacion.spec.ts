import { TAMANO_PAGINA, paginaValida, paginar, rangoTexto } from './paginacion'

const items = Array.from({ length: 42 }, (_, i) => i + 1)

describe('paginacion', () => {
  describe('paginar', () => {
    it('devuelve la primera página completa', () => {
      expect(paginar(items, 1, 15)).toEqual(items.slice(0, 15))
    })

    it('devuelve la última página incompleta', () => {
      expect(paginar(items, 3, 15)).toEqual(items.slice(30, 42))
    })

    it('devuelve vacío más allá del final', () => {
      expect(paginar(items, 9, 15)).toEqual([])
    })

    it('usa el tamaño por defecto si no se le pasa uno', () => {
      expect(paginar(items, 1).length).toBe(TAMANO_PAGINA)
    })
  })

  describe('paginaValida', () => {
    it('deja la página tal cual si está dentro del rango', () => {
      expect(paginaValida(2, 42, 15)).toBe(2)
    })

    it('baja a la última página cuando la colección se achica', () => {
      expect(paginaValida(3, 10, 15)).toBe(1)
    })

    it('nunca devuelve menos que 1, ni con la colección vacía', () => {
      expect(paginaValida(1, 0, 15)).toBe(1)
      expect(paginaValida(0, 42, 15)).toBe(1)
      expect(paginaValida(-5, 42, 15)).toBe(1)
    })
  })

  describe('rangoTexto', () => {
    it('describe una página completa', () => {
      expect(rangoTexto(1, 42, 15)).toBe('1-15 de 42')
    })

    it('describe la última página incompleta', () => {
      expect(rangoTexto(3, 42, 15)).toBe('31-42 de 42')
    })

    it('con la colección vacía no inventa un rango', () => {
      expect(rangoTexto(1, 0, 15)).toBe('0')
    })
  })
})
