import { Component, Input } from '@angular/core'
import { CountUpDirective } from 'ngx-countup'
import { Icon } from '@app/components/icon/icon'

@Component({
  selector: 'app-stat-tile',
  imports: [CountUpDirective, Icon],
  templateUrl: './stat-tile.html',
  styles: ``,
})
export class StatTile {
  @Input({ required: true }) valor!: number | string
  @Input({ required: true }) titulo!: string
  @Input({ required: true }) icono!: string
  @Input() claseAvatar = 'bg-primary-subtle text-primary'

  get esNumero(): boolean {
    return typeof this.valor === 'number'
  }

  get valorNumero(): number {
    return typeof this.valor === 'number' ? this.valor : 0
  }
}
