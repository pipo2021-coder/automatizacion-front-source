import { Component, EventEmitter, Input, Output } from '@angular/core'
import { Icon } from '@app/components/icon/icon'
import { NotaImagen } from '@app/components/nota-imagen/nota-imagen'
import { SlotPortada } from '@/app/types'
import { esTitularPrincipal, etiquetaOrigen } from '../portada-tablero-format'

// Una fila de la lista de espacios. Presentacional: no llama al backend, solo
// avisa qué quiso hacer el usuario.
@Component({
  selector: 'app-slot-fila',
  imports: [Icon, NotaImagen],
  templateUrl: './slot-fila.html',
  styles: ``,
})
export class SlotFila {
  @Input({ required: true }) slot!: SlotPortada
  // Hay una acción en vuelo sobre el tablero: los botones se deshabilitan
  // hasta que vuelva. Un PATCH de slots puede tardar varios segundos y sin
  // esto el usuario cree que no pasó nada y vuelve a apretar.
  @Input() guardando = false
  @Output() accion = new EventEmitter<{
    tipo: 'liberar' | 'elegir' | 'bloquear' | 'quitar' | 'textos'
    posicion: number
  }>()

  // Editar textos solo tiene sentido con una nota adentro: lo que se corrige
  // es lo que la IA redactó PARA esa nota. Un espacio vacío no tiene textos.
  get puedeEditarTextos(): boolean {
    return this.slot.candidato !== null
  }

  get principal(): boolean {
    return esTitularPrincipal(this.slot.posicion)
  }

  get etiqueta(): { texto: string; clase: string } {
    return etiquetaOrigen(this.slot.origen)
  }

  // 'Liberar' solo tiene sentido si hay algo fijado: un slot en 'auto' no
  // tiene nada que liberar.
  get puedeLiberar(): boolean {
    return this.slot.origen !== 'auto'
  }

  // 'Bloquear' es lo inverso: solo aparece en un espacio que hoy decide el
  // sistema y que ya tiene la nota que el editor quiere dejar clavada. Sin
  // esto, para bloquear algo que ya estaba bien había que buscar la misma
  // nota en el modal de 'Cambiar' — el backend acepta las dos cosas (fijar la
  // nota que ya está en ese espacio la deja bloqueada sin moverla), pero
  // nadie lo adivina.
  get puedeBloquear(): boolean {
    return this.slot.origen === 'auto' && this.slot.candidato !== null
  }

  // 'Quitar' solo para una nota marcada desde la nota de prensa: es la única
  // que el tablero no puede sacar de otra forma. 'Liberar' sobre una marcada
  // deshace su movimiento pero el armado siguiente la replanta en su lugar
  // preferido, así que hasta ahora no había manera de sacarla de la portada.
  // Un espacio automático o una fijada manual ya se resuelven con Bloquear y
  // Liberar — para esos el backend responde 400.
  get puedeQuitar(): boolean {
    return this.slot.origen === 'fijada_flag' && this.slot.candidato !== null
  }
}
