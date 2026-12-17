import { Component, input, output } from '@angular/core'
import { Capa, Efectos } from '@/app/types'

const SOMBRA_POR_DEFECTO = { dx: 0, dy: 0, desenfoque: 0, color: '#000000', alfa: 0.35 }

// Opacidad, rotación, sombra y desenfoque. Se monta SOLO en capas gráficas
// (`imagen`, `forma`, `texto_fijo`).
//
// NUNCA en `titulo`/`bajada`/`chip`: el backend rechaza `efectos` ahí con un
// 400 porque `drawtext` no dibuja sombras, y el equivalente para texto es
// `halo` (ver panel-zona-texto). Lo mismo con `opacidad` y `rotacion`. El
// panel se OCULTA, no se deshabilita — un control gris que no se puede tocar
// hace pensar que falta un permiso, no que la operación no existe.
@Component({
  selector: 'app-panel-grafica',
  imports: [],
  templateUrl: './panel-grafica.html',
})
export class PanelGrafica {
  capa = input.required<Capa>()
  cambio = output<Partial<Capa>>()

  efectos(): Efectos {
    return ((this.capa() as { efectos?: Efectos }).efectos ?? {}) as Efectos
  }

  sombra(): { dx: number; dy: number; desenfoque: number; color: string; alfa: number } {
    return this.efectos().sombra ?? SOMBRA_POR_DEFECTO
  }

  emitirNumero(campo: 'opacidad' | 'rotacion', valor: string): void {
    this.cambio.emit({ [campo]: +valor } as Partial<Capa>)
  }

  // La sombra viaja ENTERA: el padre hace spread a nivel de capa, así que un
  // `{ efectos: { sombra: { dx } } }` parcial borraría los otros cuatro campos.
  emitirSombra(campo: 'dx' | 'dy' | 'desenfoque' | 'alfa', valor: string): void {
    this.cambio.emit({
      efectos: { ...this.efectos(), sombra: { ...this.sombra(), [campo]: +valor } },
    } as Partial<Capa>)
  }

  emitirSombraColor(color: string): void {
    this.cambio.emit({
      efectos: { ...this.efectos(), sombra: { ...this.sombra(), color } },
    } as Partial<Capa>)
  }

  emitirDesenfoque(valor: string): void {
    this.cambio.emit({ efectos: { ...this.efectos(), desenfoque: +valor } } as Partial<Capa>)
  }
}
