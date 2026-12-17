import { Component, input, output } from '@angular/core'
import { Capa } from '@/app/types'

// La capa `contenido` es el video o la foto que sube el usuario. Es la única
// obligatoria, no se puede ocultar, borrar, duplicar ni (en el carril B)
// animar — y su panel dice todo eso, en vez de dejar que el usuario lo
// descubra con un error después de intentarlo.
@Component({
  selector: 'app-panel-contenido',
  imports: [],
  templateUrl: './panel-contenido.html',
})
export class PanelContenido {
  capa = input.required<Capa>()
  cambio = output<Partial<Capa>>()

  ajuste(): string {
    return (this.capa() as unknown as { ajuste?: string }).ajuste ?? 'contener'
  }

  emitirAjuste(ajuste: 'contener' | 'cubrir'): void {
    this.cambio.emit({ ajuste } as Partial<Capa>)
  }
}
