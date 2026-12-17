import { ColumnaEstadoCambio, DestinoColumna } from '@/app/types'

/**
 * Un destino deja de necesitar socket/polling cuando llega a un estado del
 * que solo se sale por acción explícita del usuario: 'publicado' no cambia
 * solo, 'error' solo avanza con reintentar() y 'despublicado' solo se mueve
 * si se republica (ambas devuelven el destino actualizado en la respuesta
 * HTTP directa, sin depender del socket). 'pendiente'/'publicando' sí pueden
 * cambiar solos: los mueve el worker.
 */
export function esDestinoTerminal(estado: DestinoColumna['estado']): boolean {
  return estado === 'publicado' || estado === 'error' || estado === 'despublicado'
}

export function todosLosDestinosSonTerminales(destinos: DestinoColumna[]): boolean {
  return destinos.length > 0 && destinos.every((d) => esDestinoTerminal(d.estado))
}

/** Editar está bloqueado (409 del backend) mientras algún destino publique. */
export function hayDestinoPublicando(destinos: DestinoColumna[]): boolean {
  return destinos.some((d) => d.estado === 'publicando')
}

/**
 * Aplica un evento 'columnaActualizada' a la lista local. Devuelve una lista
 * nueva (no muta) y deja intacto lo que el evento no menciona.
 */
export function aplicarCambioDeEstado(destinos: DestinoColumna[], evento: ColumnaEstadoCambio): DestinoColumna[] {
  return destinos.map((destino) => {
    if (destino._id !== evento.destinoId) return destino
    return {
      ...destino,
      estado: evento.estado,
      ...(evento.wpPostId !== undefined ? { wp_post_id: evento.wpPostId } : {}),
      ...(evento.wpPostUrl !== undefined ? { wp_post_url: evento.wpPostUrl } : {}),
      ...(evento.errorMessage !== undefined ? { error_message: evento.errorMessage } : {}),
      programado_para: evento.estado === 'programado' ? evento.programadoPara ?? destino.programado_para : undefined,
    }
  })
}
