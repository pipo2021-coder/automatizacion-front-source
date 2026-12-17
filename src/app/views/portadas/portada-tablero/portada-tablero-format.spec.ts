import { SlotPortada } from '@/app/types'
import { esTitularPrincipal, etiquetaOrigen, fechaLarga, indicadoresVencidos, slotsCubiertos, swapPosiciones } from './portada-tablero-format'

function slot(posicion: number, conCandidato: boolean): SlotPortada {
  return {
    posicion,
    origen: 'auto',
    candidato: conCandidato
      ? { notaPrensaId: `n${posicion}`, titulo: `Nota ${posicion}`, cobertura: 1, fecha: '2026-08-03', origenPool: 'propia' }
      : null,
  }
}

describe('portada-tablero-format', () => {
  describe('etiquetaOrigen', () => {
    it('distingue las tres procedencias', () => {
      expect(etiquetaOrigen('auto').texto).toBe('automática')
      expect(etiquetaOrigen('fijada_manual').texto).toBe('fijada a mano')
      expect(etiquetaOrigen('fijada_flag').texto).toBe('marcada en la nota')
    })

    it('le da una clase distinta a cada una', () => {
      const clases = [etiquetaOrigen('auto').clase, etiquetaOrigen('fijada_manual').clase, etiquetaOrigen('fijada_flag').clase]
      expect(new Set(clases).size).toBe(3)
    })
  })

  describe('esTitularPrincipal', () => {
    it('solo la posición 1 es el titular principal', () => {
      expect(esTitularPrincipal(1)).toBeTrue()
      expect(esTitularPrincipal(2)).toBeFalse()
    })
  })

  describe('slotsCubiertos', () => {
    it('cuenta solo los slots con candidato', () => {
      expect(slotsCubiertos([slot(1, true), slot(2, false), slot(3, true)])).toBe(2)
    })

    it('devuelve 0 con la lista vacía', () => {
      expect(slotsCubiertos([])).toBe(0)
    })
  })

  describe('swapPosiciones', () => {
    it('intercambia los candidatos de las dos posiciones, no inserta con corrimiento', () => {
      const slots = [slot(1, true), slot(2, true), slot(3, true)]
      const resultado = swapPosiciones(slots, 1, 3)

      expect(resultado[0].candidato?.notaPrensaId).toBe('n3')
      expect(resultado[1].candidato?.notaPrensaId).toBe('n2')
      expect(resultado[2].candidato?.notaPrensaId).toBe('n1')
    })

    it('conserva el número de posición de cada fila', () => {
      const resultado = swapPosiciones([slot(1, true), slot(2, true)], 1, 2)
      expect(resultado.map((s) => s.posicion)).toEqual([1, 2])
    })

    it('intercambia también el origen, que viaja con la nota', () => {
      const slots: SlotPortada[] = [{ ...slot(1, true), origen: 'fijada_manual' }, slot(2, true)]
      const resultado = swapPosiciones(slots, 1, 2)

      expect(resultado[0].origen).toBe('auto')
      expect(resultado[1].origen).toBe('fijada_manual')
    })

    it('no muta la lista original', () => {
      const slots = [slot(1, true), slot(2, true)]
      swapPosiciones(slots, 1, 2)
      expect(slots[0].candidato?.notaPrensaId).toBe('n1')
    })

    it('devuelve la lista intacta si alguna posición no existe', () => {
      const slots = [slot(1, true), slot(2, true)]
      expect(swapPosiciones(slots, 1, 9)).toEqual(slots)
    })
  })

  describe('fechaLarga', () => {
    it('escribe la fecha en español, sin desplazarla por zona horaria', () => {
      expect(fechaLarga('2026-08-02')).toBe('domingo 2 de agosto de 2026')
    })

    it('devuelve el texto original si no es una fecha válida', () => {
      expect(fechaLarga('')).toBe('')
    })
  })

  describe('indicadoresVencidos', () => {
    const ahora = new Date('2026-08-03T12:00:00Z')

    it('marca vencido lo que tiene más de 24 horas', () => {
      expect(indicadoresVencidos('2026-08-01T12:00:00Z', ahora)).toBeTrue()
    })

    it('no marca vencido lo cargado hace unas horas', () => {
      expect(indicadoresVencidos('2026-08-03T06:00:00Z', ahora)).toBeFalse()
    })

    it('sin fecha no inventa un vencimiento', () => {
      expect(indicadoresVencidos(undefined, ahora)).toBeFalse()
    })
  })

})
