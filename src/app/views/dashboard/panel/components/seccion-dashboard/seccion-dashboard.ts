import { Component, Input } from '@angular/core'
import { SeccionDashboard } from '@/app/types'
import { StatTile } from '../stat-tile/stat-tile'
import { TrabajosPorDiaChart } from '../trabajos-por-dia-chart/trabajos-por-dia-chart'
import { RendersPorEstadoChart } from '../renders-por-estado-chart/renders-por-estado-chart'
import { PublicacionesPorEstadoChart } from '../publicaciones-por-estado-chart/publicaciones-por-estado-chart'
import { formatoDuracionMs, formatoPorcentaje } from '../../dashboard-format'

@Component({
  selector: 'app-seccion-dashboard',
  imports: [StatTile, TrabajosPorDiaChart, RendersPorEstadoChart, PublicacionesPorEstadoChart],
  templateUrl: './seccion-dashboard.html',
  styles: ``,
})
export class SeccionDashboardCard {
  @Input({ required: true }) seccion!: SeccionDashboard
  @Input() titulo = ''

  formatoPorcentaje = formatoPorcentaje
  formatoDuracionMs = formatoDuracionMs
}
