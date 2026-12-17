import { ProgresoPublicacionesEvent, ProgresoPublicacionInfo, ProgresoTrabajoEvent, ProgresoTrabajoInfo } from '@/app/types'

// Un trabajo con todos sus renders terminados no está en curso, diga lo que
// diga su estado_general.
//
// Bug real (2026-08-03): el widget mostraba trabajos en 1/1 y 15/15 que no se
// iban nunca, ni recargando la página. El backend los seguía reportando
// 'procesando' aunque sus renders ya habían terminado — pasa cuando alguno
// termina en 'error', porque el conteo de completados incluye los fallados.
// Mientras el backend no cierre esos trabajos, el front no tiene por qué
// anunciarlos como trabajo en curso: ya tiene el dato de que no queda nada
// corriendo.
//
// 0/0 NO cuenta como terminado: es un trabajo recién creado desde un link,
// todavía en 'descargando', al que ni siquiera se le crearon los renders.
export function todosLosRendersTerminaron(info: Pick<ProgresoTrabajoInfo, 'completados' | 'total'>): boolean {
  return info.total > 0 && info.completados >= info.total
}

export function registrarTrabajo(
  actual: Map<string, ProgresoTrabajoInfo>,
  trabajoId: string,
  info: ProgresoTrabajoInfo
): Map<string, ProgresoTrabajoInfo> {
  if (todosLosRendersTerminaron(info)) {
    if (!actual.has(trabajoId)) return actual
    const siguiente = new Map(actual)
    siguiente.delete(trabajoId)
    return siguiente
  }

  const siguiente = new Map(actual)
  siguiente.set(trabajoId, info)
  return siguiente
}

export type ResultadoActualizarProgreso = {
  mapa: Map<string, ProgresoTrabajoInfo>
  desconocido: boolean
}

// Ignora eventos de un trabajoId todavía no registrado (sin descripcion/tipo
// no hay nada mostrable) y reporta `desconocido: true` para que el caller
// dispare el fallback de GET /trabajos/:id (ver spec sección 5.1.1).
export function actualizarProgreso(actual: Map<string, ProgresoTrabajoInfo>, evento: ProgresoTrabajoEvent): ResultadoActualizarProgreso {
  const existente = actual.get(evento.trabajoId)

  // 'descargando' es una fase previa (como 'generando_textos'): total=0, NO
  // es terminal — cae al update de progreso de abajo. Los terminales sacan
  // el trabajo del widget: 'completo', y los dos de error.
  if (
    evento.estadoGeneral === 'completo' ||
    evento.estadoGeneral === 'error_generando_textos' ||
    evento.estadoGeneral === 'error_descarga'
  ) {
    if (!existente) {
      return { mapa: actual, desconocido: false }
    }
    const siguiente = new Map(actual)
    siguiente.delete(evento.trabajoId)
    return { mapa: siguiente, desconocido: false }
  }

  // Antes de pedir metadata de un trabajo desconocido: si el evento ya lo
  // muestra terminado, no hay nada que agregar al widget.
  if (todosLosRendersTerminaron(evento)) {
    if (!existente) {
      return { mapa: actual, desconocido: false }
    }
    const siguiente = new Map(actual)
    siguiente.delete(evento.trabajoId)
    return { mapa: siguiente, desconocido: false }
  }

  if (!existente) {
    return { mapa: actual, desconocido: true }
  }

  const siguiente = new Map(actual)
  siguiente.set(evento.trabajoId, { ...existente, completados: evento.completados, total: evento.total })
  return { mapa: siguiente, desconocido: false }
}

// A diferencia de actualizarProgreso (renders), acá no hace falta un
// fallback de "desconocido" — el payload del evento ya trae `descripcion`
// (ver spec sección 5.1.1), así que siempre hay algo mostrable de una.
export function actualizarPublicaciones(
  actual: Map<string, ProgresoPublicacionInfo>,
  evento: ProgresoPublicacionesEvent
): Map<string, ProgresoPublicacionInfo> {
  if (evento.publicando === 0) {
    if (!actual.has(evento.trabajoId)) return actual
    const siguiente = new Map(actual)
    siguiente.delete(evento.trabajoId)
    return siguiente
  }

  const siguiente = new Map(actual)
  siguiente.set(evento.trabajoId, { contexto: evento.contexto, publicando: evento.publicando })
  return siguiente
}
