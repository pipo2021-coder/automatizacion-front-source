import { ProgresoPublicacionesEvent, ProgresoPublicacionInfo, ProgresoTrabajoEvent, ProgresoTrabajoInfo } from '@/app/types'
import { actualizarProgreso, actualizarPublicaciones, registrarTrabajo } from './trabajos-progreso.reducer'

describe('trabajos-progreso.reducer', () => {
  const infoBase: ProgresoTrabajoInfo = { contexto: 'Nota de prensa', tipo: 'video', completados: 0, total: 5 }

  describe('registrarTrabajo', () => {
    it('agrega una entrada nueva sin mutar el mapa original', () => {
      const original = new Map<string, ProgresoTrabajoInfo>()

      const resultado = registrarTrabajo(original, 'trabajo-1', infoBase)

      expect(resultado.get('trabajo-1')).toEqual(infoBase)
      expect(original.size).toBe(0)
    })

    it('sobrescribe una entrada existente', () => {
      const original = new Map([['trabajo-1', infoBase]])
      const actualizado = { ...infoBase, completados: 3 }

      const resultado = registrarTrabajo(original, 'trabajo-1', actualizado)

      expect(resultado.get('trabajo-1')).toEqual(actualizado)
    })
  })

  describe('actualizarProgreso', () => {
    it('actualiza completados/total de un trabajo conocido, preservando descripcion/tipo', () => {
      const original = new Map([['trabajo-1', infoBase]])
      const evento: ProgresoTrabajoEvent = { trabajoId: 'trabajo-1', completados: 2, total: 5, estadoGeneral: 'procesando' }

      const { mapa, desconocido } = actualizarProgreso(original, evento)

      expect(desconocido).toBe(false)
      expect(mapa.get('trabajo-1')).toEqual({ ...infoBase, completados: 2, total: 5 })
      expect(original.get('trabajo-1')).toEqual(infoBase)
    })

    it('elimina el trabajo del mapa cuando llega estadoGeneral completo', () => {
      const original = new Map([['trabajo-1', infoBase]])
      const evento: ProgresoTrabajoEvent = { trabajoId: 'trabajo-1', completados: 5, total: 5, estadoGeneral: 'completo' }

      const { mapa, desconocido } = actualizarProgreso(original, evento)

      expect(desconocido).toBe(false)
      expect(mapa.has('trabajo-1')).toBe(false)
    })

    it('elimina el trabajo del mapa cuando llega estadoGeneral error_generando_textos', () => {
      const original = new Map([['trabajo-1', infoBase]])
      const evento: ProgresoTrabajoEvent = {
        trabajoId: 'trabajo-1',
        completados: 2,
        total: 5,
        estadoGeneral: 'error_generando_textos',
      }

      const { mapa, desconocido } = actualizarProgreso(original, evento)

      expect(desconocido).toBe(false)
      expect(mapa.has('trabajo-1')).toBe(false)
    })

    it('reporta desconocido:true y no toca el mapa si el trabajoId no está registrado', () => {
      const original = new Map<string, ProgresoTrabajoInfo>()
      const evento: ProgresoTrabajoEvent = { trabajoId: 'trabajo-x', completados: 1, total: 5, estadoGeneral: 'procesando' }

      const { mapa, desconocido } = actualizarProgreso(original, evento)

      expect(desconocido).toBe(true)
      expect(mapa).toBe(original)
    })

    it('ignora un completo de un trabajoId desconocido sin marcarlo desconocido', () => {
      const original = new Map<string, ProgresoTrabajoInfo>()
      const evento: ProgresoTrabajoEvent = { trabajoId: 'trabajo-x', completados: 5, total: 5, estadoGeneral: 'completo' }

      const { mapa, desconocido } = actualizarProgreso(original, evento)

      expect(desconocido).toBe(false)
      expect(mapa).toBe(original)
    })
  })

  describe('actualizarPublicaciones', () => {
    const infoPublicacion: ProgresoPublicacionInfo = { contexto: 'Nota de prensa', publicando: 2 }

    it('agrega o actualiza la entrada cuando publicando > 0', () => {
      const original = new Map<string, ProgresoPublicacionInfo>()
      const evento: ProgresoPublicacionesEvent = { trabajoId: 'trabajo-1', contexto: 'Nota de prensa', publicando: 2 }

      const resultado = actualizarPublicaciones(original, evento)

      expect(resultado.get('trabajo-1')).toEqual(infoPublicacion)
      expect(original.size).toBe(0)
    })

    it('sobrescribe una entrada existente con el nuevo conteo', () => {
      const original = new Map([['trabajo-1', infoPublicacion]])
      const evento: ProgresoPublicacionesEvent = { trabajoId: 'trabajo-1', contexto: 'Nota de prensa', publicando: 5 }

      const resultado = actualizarPublicaciones(original, evento)

      expect(resultado.get('trabajo-1')).toEqual({ contexto: 'Nota de prensa', publicando: 5 })
    })

    it('elimina la entrada cuando publicando llega a 0', () => {
      const original = new Map([['trabajo-1', infoPublicacion]])
      const evento: ProgresoPublicacionesEvent = { trabajoId: 'trabajo-1', contexto: 'Nota de prensa', publicando: 0 }

      const resultado = actualizarPublicaciones(original, evento)

      expect(resultado.has('trabajo-1')).toBe(false)
    })

    it('un publicando:0 de un trabajoId no registrado no hace nada (mismo mapa)', () => {
      const original = new Map<string, ProgresoPublicacionInfo>()
      const evento: ProgresoPublicacionesEvent = { trabajoId: 'trabajo-x', contexto: 'Nota de prensa', publicando: 0 }

      const resultado = actualizarPublicaciones(original, evento)

      expect(resultado).toBe(original)
    })
  })

  // Bug real (2026-08-03): el widget mostraba trabajos en 1/1 y 15/15 que no
  // desaparecían nunca, ni recargando. El backend los sigue reportando
  // 'procesando' aunque todos sus renders terminaron (típicamente cuando uno
  // terminó en 'error'). Un trabajo con todos sus renders terminados no está
  // en curso, diga lo que diga estado_general.
  describe('trabajos con todos los renders terminados', () => {
    it('registrarTrabajo no agrega un trabajo que ya llegó a N/N', () => {
      const original = new Map<string, ProgresoTrabajoInfo>()

      const resultado = registrarTrabajo(original, 'trabajo-1', { ...infoBase, completados: 5, total: 5 })

      expect(resultado.has('trabajo-1')).toBeFalse()
    })

    it('registrarTrabajo saca del mapa un trabajo que llegó a N/N', () => {
      const original = new Map([['trabajo-1', { ...infoBase, completados: 4 }]])

      const resultado = registrarTrabajo(original, 'trabajo-1', { ...infoBase, completados: 5, total: 5 })

      expect(resultado.has('trabajo-1')).toBeFalse()
      expect(original.get('trabajo-1')?.completados).toBe(4)
    })

    it('registrarTrabajo sí agrega un trabajo todavía en curso', () => {
      const resultado = registrarTrabajo(new Map(), 'trabajo-1', { ...infoBase, completados: 4, total: 5 })

      expect(resultado.get('trabajo-1')?.completados).toBe(4)
    })

    // Un trabajo recién creado desde un link arranca en 'descargando' sin
    // renders todavía: 0/0 NO es "terminado", es "ni empezó".
    it('registrarTrabajo agrega un trabajo en 0/0 (todavía sin renders)', () => {
      const resultado = registrarTrabajo(new Map(), 'trabajo-1', { ...infoBase, completados: 0, total: 0 })

      expect(resultado.has('trabajo-1')).toBeTrue()
    })

    it('actualizarProgreso saca el trabajo cuando el evento lo lleva a N/N, aunque siga procesando', () => {
      const original = new Map([['trabajo-1', infoBase]])
      const evento: ProgresoTrabajoEvent = { trabajoId: 'trabajo-1', completados: 5, total: 5, estadoGeneral: 'procesando' }

      const { mapa, desconocido } = actualizarProgreso(original, evento)

      expect(desconocido).toBeFalse()
      expect(mapa.has('trabajo-1')).toBeFalse()
    })

    it('actualizarProgreso no pide metadata de un trabajo desconocido que ya está en N/N', () => {
      const evento: ProgresoTrabajoEvent = { trabajoId: 'trabajo-9', completados: 5, total: 5, estadoGeneral: 'procesando' }

      const { mapa, desconocido } = actualizarProgreso(new Map(), evento)

      expect(desconocido).toBeFalse()
      expect(mapa.size).toBe(0)
    })
  })
})
