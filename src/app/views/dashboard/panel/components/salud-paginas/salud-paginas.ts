import { Component, Input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { Icon } from '@app/components/icon/icon'
import { SaludPaginas } from '@/app/types'
import { claseSeveridadFormatosCompletos } from '../../dashboard-format'

@Component({
  selector: 'app-salud-paginas',
  imports: [RouterLink, Icon],
  templateUrl: './salud-paginas.html',
  styles: ``,
})
export class SaludPaginasCard {
  @Input({ required: true }) paginas!: SaludPaginas

  claseSeveridadFormatosCompletos = claseSeveridadFormatosCompletos

  readonly clavesFormatos: Array<'0' | '1' | '2' | '3'> = ['0', '1', '2', '3']
}
