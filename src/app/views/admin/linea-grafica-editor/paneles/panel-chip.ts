import { Component, input, output } from '@angular/core'
import { Capa, ChipAnclaje } from '@/app/types'

// Los 7 campos exclusivos del `chip`, que se suman a los de zona de texto.
//
// `relleno_color` es un STRING suelto, no el objeto `relleno` de la capa
// `forma`. Están renombrados a propósito en los dos lados del contrato para
// que nadie los confunda; no comparten control.
//
// `max_width` NO es `w`: `w` es la caja que edita el editor, `max_width` es el
// techo que ve el render, y solo existe si estaba configurado (si no, el
// backend deriva un fallback del ancho del lienzo). Por eso se muestra vacío
// cuando no está, y no con el valor de `w`.
@Component({
  selector: 'app-panel-chip',
  imports: [],
  templateUrl: './panel-chip.html',
})
export class PanelChip {
  capa = input.required<Capa>()
  cambio = output<Partial<Capa>>()

  private campo<T>(nombre: string, porDefecto: T): T {
    const v = (this.capa() as unknown as Record<string, unknown>)[nombre]
    return (v ?? porDefecto) as T
  }

  padX(): number {
    return this.campo('pad_x', 0)
  }
  rellenoColor(): string {
    return this.campo('relleno_color', '#000000')
  }
  radio(): number {
    return this.campo('radio', 0)
  }
  cola(): boolean {
    return this.campo('cola', false)
  }
  anclaje(): ChipAnclaje {
    return this.campo<ChipAnclaje>('anclaje', 'fija')
  }
  margen(): number {
    return this.campo('margen', 0)
  }

  maxWidth(): number | string {
    return (this.capa() as unknown as { max_width?: number }).max_width ?? ''
  }

  emitirNumero(campo: string, valor: string): void {
    this.cambio.emit({ [campo]: +valor } as Partial<Capa>)
  }

  emitirTexto(campo: string, valor: string): void {
    this.cambio.emit({ [campo]: valor } as Partial<Capa>)
  }

  emitirBooleano(campo: string, valor: boolean): void {
    this.cambio.emit({ [campo]: valor } as Partial<Capa>)
  }
}
