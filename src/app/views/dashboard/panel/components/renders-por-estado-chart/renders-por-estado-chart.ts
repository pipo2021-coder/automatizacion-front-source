import { Component, Input } from '@angular/core'
import { ChartConfiguration } from 'chart.js'
import { getColor } from '@/app/utils/string'
import { RenderJobEstado } from '@/app/types'
import { Chartjs } from '@app/components/chartjs/chartjs'

const LABEL_POR_ESTADO: Record<RenderJobEstado, string> = {
  pendiente: 'Pendiente',
  renderizando: 'Renderizando',
  listo: 'Listo',
  error: 'Error',
  aceptado: 'Aceptado',
  guardado: 'Guardado',
  descartado: 'Descartado',
}

const ORDEN_ESTADOS: RenderJobEstado[] = ['pendiente', 'renderizando', 'listo', 'error', 'aceptado', 'guardado', 'descartado']

@Component({
  selector: 'app-renders-por-estado-chart',
  imports: [Chartjs],
  templateUrl: './renders-por-estado-chart.html',
  styles: ``,
})
export class RendersPorEstadoChart {
  @Input({ required: true }) rendersPorEstado!: Record<RenderJobEstado, number>

  // Mismo criterio de "color por significado" que dashboard-format.ts
  // (Task 1) — pero acá hacen falta valores de color reales para
  // Chart.js, no clases Bootstrap, así que se leen las variables CSS del
  // tema activo vía getColor().
  private colorPorEstado(estado: RenderJobEstado): string {
    switch (estado) {
      case 'pendiente':
        return getColor('secondary')
      case 'renderizando':
        return getColor('warning')
      case 'listo':
        return getColor('info')
      case 'error':
        return getColor('danger')
      case 'aceptado':
      case 'guardado':
        return getColor('success')
      case 'descartado':
        return getColor('dark-rgb', 0.25)
    }
  }

  getOptions = (): ChartConfiguration => ({
    type: 'bar',
    data: {
      labels: ORDEN_ESTADOS.map((e) => LABEL_POR_ESTADO[e]),
      datasets: [
        {
          label: 'Renders',
          data: ORDEN_ESTADOS.map((e) => this.rendersPorEstado[e]),
          backgroundColor: ORDEN_ESTADOS.map((e) => this.colorPorEstado(e)),
        },
      ],
    },
    options: {
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
      },
    },
  })
}
