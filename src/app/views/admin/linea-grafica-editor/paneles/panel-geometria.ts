import { Component, input, output } from '@angular/core'
import { Capa } from '@/app/types'

// Nombre y caja de cualquier capa. Primero de los paneles y el que fija el
// contrato de todos: sin estado propio, sin escribir en el documento — recibe
// la capa y emite la intención de cambio. El padre es el único que muta.
//
// Los valores son CANÓNICOS, no píxeles de pantalla (ver escala.ts).
@Component({
  selector: 'app-panel-geometria',
  imports: [],
  templateUrl: './panel-geometria.html',
})
export class PanelGeometria {
  capa = input.required<Capa>()
  cambio = output<Partial<Capa>>()

  campos: { clave: 'x' | 'y' | 'w' | 'h'; etiqueta: string }[] = [
    { clave: 'x', etiqueta: 'x' },
    { clave: 'y', etiqueta: 'y' },
    { clave: 'w', etiqueta: 'ancho' },
    { clave: 'h', etiqueta: 'alto' },
  ]

  valor(clave: 'x' | 'y' | 'w' | 'h'): number {
    return this.capa()[clave]
  }

  emitirNumero(campo: 'x' | 'y' | 'w' | 'h', valor: string): void {
    this.cambio.emit({ [campo]: +valor } as Partial<Capa>)
  }

  emitirNombre(nombre: string): void {
    this.cambio.emit({ nombre } as Partial<Capa>)
  }
}
