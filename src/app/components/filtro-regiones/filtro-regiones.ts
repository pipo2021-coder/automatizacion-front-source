import { Component, EventEmitter, Input, Output } from '@angular/core'
import { Icon } from '@app/components/icon/icon'

// Chips de región acumulativos (multi-selección) para el checklist de
// páginas. Tocar una región la suma al filtro; tocarla de nuevo la saca.
// La lógica de qué páginas quedan seleccionadas vive en el componente que
// lo usa (ver core/paginas-region-filtro.ts) — acá solo se maneja el set de
// regiones activas.
@Component({
  selector: 'app-filtro-regiones',
  imports: [Icon],
  templateUrl: './filtro-regiones.html',
  styles: ``,
})
export class FiltroRegiones {
  @Input({ required: true }) regiones: string[] = []
  @Input({ required: true }) seleccionadas: Set<string> = new Set()

  @Output() seleccionadasChange = new EventEmitter<Set<string>>()

  estaActiva(region: string): boolean {
    return this.seleccionadas.has(region)
  }

  toggle(region: string): void {
    const siguiente = new Set(this.seleccionadas)
    if (siguiente.has(region)) {
      siguiente.delete(region)
    } else {
      siguiente.add(region)
    }
    this.seleccionadasChange.emit(siguiente)
  }

  limpiar(): void {
    this.seleccionadasChange.emit(new Set())
  }
}
