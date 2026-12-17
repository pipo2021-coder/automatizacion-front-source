import { Component, input, output } from '@angular/core'
import { Capa } from '@/app/types'

// El texto y la tipografía de una capa `texto_fijo`. Es la capa cuyo
// contenido NO cambia entre renders — a diferencia de `titulo`/`bajada`, que
// los escribe el usuario al crear el trabajo.
//
// El campo `fuente` va en SOLO LECTURA hasta el carril B: elegir la fuente
// necesita `GET /paginas/:id/fuentes`, y un campo libre invitaría a tipear una
// ruta a mano — que es exactamente el error que el selector viene a evitar.
@Component({
  selector: 'app-panel-texto-fijo',
  imports: [],
  templateUrl: './panel-texto-fijo.html',
})
export class PanelTextoFijo {
  capa = input.required<Capa>()
  cambio = output<Partial<Capa>>()

  valor(campo: 'texto' | 'fuente' | 'color' | 'align'): string {
    return String((this.capa() as unknown as Record<string, unknown>)[campo] ?? '')
  }

  tamano(): number {
    return (this.capa() as unknown as { tamano?: number }).tamano ?? 0
  }

  emitirTexto(texto: string): void {
    this.cambio.emit({ texto } as Partial<Capa>)
  }

  emitirTamano(valor: string): void {
    this.cambio.emit({ tamano: +valor } as Partial<Capa>)
  }

  emitirColor(color: string): void {
    this.cambio.emit({ color } as Partial<Capa>)
  }

  emitirAlign(align: 'izquierda' | 'centro'): void {
    this.cambio.emit({ align } as Partial<Capa>)
  }
}
