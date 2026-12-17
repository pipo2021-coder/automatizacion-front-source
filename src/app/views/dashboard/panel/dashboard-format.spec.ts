import { DestinoEstado, RenderJobEstado } from '@/app/types'
import { claseEstado, claseEstadoDestino, claseSeveridadFormatosCompletos, formatoDuracionMs, formatoPorcentaje } from './dashboard-format'

describe('dashboard-format', () => {
  describe('claseEstado', () => {
    const casos: Array<[RenderJobEstado, string]> = [
      ['pendiente', 'bg-secondary-subtle text-secondary'],
      ['renderizando', 'bg-warning-subtle text-warning'],
      ['listo', 'bg-info-subtle text-info'],
      ['error', 'bg-danger-subtle text-danger'],
      ['aceptado', 'bg-success-subtle text-success'],
      ['guardado', 'bg-success-subtle text-success'],
      ['descartado', 'bg-light text-muted'],
    ]

    for (const [estado, esperado] of casos) {
      it(`mapea '${estado}' a '${esperado}'`, () => {
        expect(claseEstado(estado)).toBe(esperado)
      })
    }
  })

  describe('claseEstadoDestino', () => {
    const casos: Array<[DestinoEstado, string]> = [
      ['borrador', 'bg-secondary-subtle text-secondary'],
      ['programado', 'bg-info-subtle text-info'],
      ['pendiente', 'bg-secondary-subtle text-secondary'],
      ['publicando', 'bg-warning-subtle text-warning'],
      ['publicado', 'bg-success-subtle text-success'],
      ['error', 'bg-danger-subtle text-danger'],
    ]

    for (const [estado, esperado] of casos) {
      it(`mapea '${estado}' a '${esperado}'`, () => {
        expect(claseEstadoDestino(estado)).toBe(esperado)
      })
    }
  })

  describe('formatoPorcentaje', () => {
    it('devuelve — cuando el valor es null', () => {
      expect(formatoPorcentaje(null)).toBe('—')
    })

    it('formatea un número con 1 decimal y símbolo %', () => {
      expect(formatoPorcentaje(88.9)).toBe('88.9%')
    })

    it('formatea un entero con .0', () => {
      expect(formatoPorcentaje(100)).toBe('100.0%')
    })

    it('formatea 0 como 0.0% (0 es un dato real, no ausencia)', () => {
      expect(formatoPorcentaje(0)).toBe('0.0%')
    })
  })

  describe('formatoDuracionMs', () => {
    it('devuelve — cuando el valor es null', () => {
      expect(formatoDuracionMs(null)).toBe('—')
    })

    it('formatea milisegundos sub-minuto como 0:ss', () => {
      expect(formatoDuracionMs(1200)).toBe('0:01')
      expect(formatoDuracionMs(4300)).toBe('0:04')
    })

    it('formatea minutos y segundos con padding de 2 dígitos', () => {
      expect(formatoDuracionMs(65000)).toBe('1:05')
    })

    it('formatea 0ms como 0:00 (0 es un dato real, no ausencia)', () => {
      expect(formatoDuracionMs(0)).toBe('0:00')
    })
  })

  describe('claseSeveridadFormatosCompletos', () => {
    it('marca 0 formatos como danger', () => {
      expect(claseSeveridadFormatosCompletos('0')).toBe('bg-danger-subtle text-danger')
    })

    it('marca 1 y 2 formatos como warning', () => {
      expect(claseSeveridadFormatosCompletos('1')).toBe('bg-warning-subtle text-warning')
      expect(claseSeveridadFormatosCompletos('2')).toBe('bg-warning-subtle text-warning')
    })

    it('marca 3 formatos (completo) como success', () => {
      expect(claseSeveridadFormatosCompletos('3')).toBe('bg-success-subtle text-success')
    })
  })
})
