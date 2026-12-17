import { ColumnaEstadoCambio, DestinoColumna } from '@/app/types'
import { aplicarCambioDeEstado, esDestinoTerminal, hayDestinoPublicando, todosLosDestinosSonTerminales } from './columna-detalle-format'

describe('columna-detalle-format', () => {
  const destino = (overrides: Partial<DestinoColumna> = {}): DestinoColumna => ({
    _id: 'd1',
    columna_id: 'k1',
    pagina_id: 'p1',
    estado: 'pendiente',
    createdAt: '2026-08-14T00:00:00.000Z',
    updatedAt: '2026-08-14T00:00:00.000Z',
    ...overrides,
  })

  describe('esDestinoTerminal', () => {
    it('publicado, error y despublicado son terminales', () => {
      expect(esDestinoTerminal('publicado')).toBe(true)
      expect(esDestinoTerminal('error')).toBe(true)
      expect(esDestinoTerminal('despublicado')).toBe(true)
    })

    it('pendiente y publicando no lo son', () => {
      expect(esDestinoTerminal('pendiente')).toBe(false)
      expect(esDestinoTerminal('publicando')).toBe(false)
    })

    it('programado no es terminal', () => {
      expect(esDestinoTerminal('programado')).toBeFalse()
    })
  })

  describe('todosLosDestinosSonTerminales', () => {
    it('es falso si alguno sigue moviéndose', () => {
      expect(todosLosDestinosSonTerminales([destino({ estado: 'publicado' }), destino({ _id: 'd2', estado: 'publicando' })])).toBe(false)
    })

    it('es verdadero cuando todos llegaron', () => {
      expect(todosLosDestinosSonTerminales([destino({ estado: 'publicado' }), destino({ _id: 'd2', estado: 'error' })])).toBe(true)
    })

    it('sin destinos es falso: no hay nada que dar por terminado', () => {
      expect(todosLosDestinosSonTerminales([])).toBe(false)
    })
  })

  describe('hayDestinoPublicando', () => {
    it('detecta el bloqueo de edición', () => {
      expect(hayDestinoPublicando([destino({ estado: 'publicando' })])).toBe(true)
      expect(hayDestinoPublicando([destino({ estado: 'pendiente' })])).toBe(false)
    })
  })

  describe('aplicarCambioDeEstado', () => {
    const evento = (overrides: Partial<ColumnaEstadoCambio> = {}): ColumnaEstadoCambio => ({
      columnaId: 'k1',
      destinoId: 'd1',
      paginaId: 'p1',
      estado: 'publicado',
      ...overrides,
    })

    it('actualiza el destino que nombra el evento', () => {
      const resultado = aplicarCambioDeEstado([destino(), destino({ _id: 'd2' })], evento({ wpPostUrl: 'https://medio.bo/nota' }))

      expect(resultado[0].estado).toBe('publicado')
      expect(resultado[0].wp_post_url).toBe('https://medio.bo/nota')
      expect(resultado[1].estado).toBe('pendiente')
    })

    it('guarda el mensaje de error cuando el evento lo trae', () => {
      const resultado = aplicarCambioDeEstado([destino()], evento({ estado: 'error', errorMessage: 'WordPress rechazó el post' }))
      expect(resultado[0].error_message).toBe('WordPress rechazó el post')
    })

    it('ignora un evento de un destino que no está en la lista', () => {
      const original = [destino()]
      expect(aplicarCambioDeEstado(original, evento({ destinoId: 'otro' }))).toEqual(original)
    })

    it('aplica programadoPara al pasar a programado y lo limpia al salir', () => {
      const base = [destino({ estado: 'pendiente' })]
      const prog = aplicarCambioDeEstado(base, evento({ estado: 'programado', programadoPara: '2026-09-23T22:00:00Z' }))
      expect(prog[0].programado_para).toBe('2026-09-23T22:00:00Z')

      const sale = aplicarCambioDeEstado(prog, evento({ estado: 'pendiente' }))
      expect(sale[0].programado_para).toBeUndefined()
    })
  })
})
