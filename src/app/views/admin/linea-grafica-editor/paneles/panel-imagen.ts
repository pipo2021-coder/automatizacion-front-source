import { Component, input, output } from '@angular/core'
import { Capa, Pieza } from '@/app/types'

// Qué pieza usa una capa `imagen` y cómo se ajusta. El `archivo` se guarda tal
// cual lo devuelve el backend (`pieza.archivo`): es la ruta que el render sabe
// resolver, y componerla a mano acá la rompería.
@Component({
  selector: 'app-panel-imagen',
  imports: [],
  templateUrl: './panel-imagen.html',
})
export class PanelImagen {
  capa = input.required<Capa>()
  piezas = input.required<Pieza[]>()
  cambio = output<Partial<Capa>>()

  archivo(): string {
    return (this.capa() as unknown as { archivo?: string }).archivo ?? ''
  }

  ajuste(): string {
    return (this.capa() as unknown as { ajuste?: string }).ajuste ?? 'contener'
  }

  // Una capa migrada del `.zip` apunta a su artboard
  // (`franja_svg_path`/`logo_svg_path`), que no es una pieza de la biblioteca.
  // Sin esto el `<select>` no tenía ninguna opción con ese valor y se dibujaba
  // en blanco o mostrando la primera pieza de la lista: le mentía al admin
  // sobre a qué apunta la capa que está mirando.
  estaEnBiblioteca(): boolean {
    const archivo = this.archivo()
    return this.piezas().some((p) => p.archivo === archivo)
  }

  nombreSuelto(): string {
    const archivo = this.archivo()
    return archivo.split(/[\\/]/).pop() ?? archivo
  }

  emitirArchivo(archivo: string): void {
    this.cambio.emit({ archivo } as Partial<Capa>)
  }

  emitirAjuste(ajuste: string): void {
    this.cambio.emit({ ajuste } as Partial<Capa>)
  }
}
