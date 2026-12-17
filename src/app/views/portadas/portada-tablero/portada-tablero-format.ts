import dayjs from 'dayjs'
import 'dayjs/locale/es'
import { OrigenSlot, SlotPortada } from '@/app/types'

const HORAS_PARA_VENCER = 24

// Cómo se ve cada procedencia en el chip de la fila. Los tres casos tienen
// que verse distinto: es lo que le dice al editor qué decidió el sistema y
// qué decidió una persona.
export function etiquetaOrigen(origen: OrigenSlot): { texto: string; clase: string } {
  switch (origen) {
    case 'fijada_manual':
      return { texto: 'fijada a mano', clase: 'badge bg-primary-subtle text-primary' }
    case 'fijada_flag':
      return { texto: 'marcada en la nota', clase: 'badge bg-warning-subtle text-warning' }
    default:
      return { texto: 'automática', clase: 'badge bg-secondary-subtle text-secondary' }
  }
}

// El slot 1 es el titular principal en los 20 diseños.
export function esTitularPrincipal(posicion: number): boolean {
  return posicion === 1
}

export function slotsCubiertos(slots: SlotPortada[]): number {
  return slots.filter((s) => s.candidato !== null).length
}

// El backend trata 'mover' como un swap entre dos posiciones, no como una
// inserción con corrimiento: el reordenamiento optimista del drag tiene que
// espejar eso (por eso NO se usa el moveItemInArray del CDK).
//
// El candidato y su origen viajan juntos: si movés una nota fijada a mano,
// sigue estando fijada a mano en su nueva posición.
export function swapPosiciones(slots: SlotPortada[], origen: number, destino: number): SlotPortada[] {
  const iOrigen = slots.findIndex((s) => s.posicion === origen)
  const iDestino = slots.findIndex((s) => s.posicion === destino)
  if (iOrigen === -1 || iDestino === -1) return slots

  const copia = slots.map((s) => ({ ...s }))
  const candidatoOrigen = copia[iOrigen].candidato
  const procedenciaOrigen = copia[iOrigen].origen
  copia[iOrigen].candidato = copia[iDestino].candidato
  copia[iOrigen].origen = copia[iDestino].origen
  copia[iDestino].candidato = candidatoOrigen
  copia[iDestino].origen = procedenciaOrigen

  return copia
}

// 'YYYY-MM-DD' → 'domingo 2 de agosto de 2026'. dayjs parsea ese formato
// como medianoche local, así que la fecha no se corre un día por zona
// horaria (el backend la manda ya resuelta en America/La_Paz).
export function fechaLarga(fecha: string): string {
  if (!fecha) return fecha
  const d = dayjs(fecha)
  if (!d.isValid()) return fecha
  return d.locale('es').format('dddd D [de] MMMM [de] YYYY')
}

// Los indicadores los carga alguien a mano, no hay fuente automática: si
// pasó más de un día conviene avisar. Sin fecha del backend no se inventa
// un vencimiento.
export function indicadoresVencidos(updatedAt: string | undefined, ahora = new Date()): boolean {
  if (!updatedAt) return false
  const d = dayjs(updatedAt)
  if (!d.isValid()) return false
  return dayjs(ahora).diff(d, 'hour') >= HORAS_PARA_VENCER
}

