import { indiceReal, moverEnArray } from './orden'

describe('orden.ts — índice mostrado <-> índice del array', () => {
  describe('indiceReal', () => {
    // El array va de abajo hacia arriba (índice 0 = capa de más abajo) y la
    // lista se dibuja invertida, así que la fila de ARRIBA de la lista es el
    // ÚLTIMO elemento del array. Con 6 capas: mostrado 0 -> real 5.
    it('invierte el índice contra el total', () => {
      expect(indiceReal(0, 6)).toBe(5)
      expect(indiceReal(5, 6)).toBe(0)
    })

    // Elegido a propósito con total PAR: con total impar el elemento del
    // medio mapea a sí mismo y una implementación que devuelva el índice tal
    // cual pasaría el caso central sin hacer nada.
    it('no es la identidad en el medio de una lista par', () => {
      expect(indiceReal(2, 6)).toBe(3)
      expect(indiceReal(3, 6)).toBe(2)
    })
  })

  describe('moverEnArray', () => {
    // Inserción con corrimiento, NO swap: mover una capa tres lugares arriba
    // en un panel de capas empuja a las intermedias, no las intercambia.
    // (El swap es de portadas y es otra cosa; ver the project notes §17.2.)
    it('inserta corriendo el resto, no intercambia', () => {
      expect(moverEnArray(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    })

    it('no muta el array original', () => {
      const original = ['a', 'b', 'c']
      moverEnArray(original, 0, 2)
      expect(original).toEqual(['a', 'b', 'c'])
    })

    it('devuelve una copia igual si los índices coinciden', () => {
      expect(moverEnArray(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
    })
  })
})
