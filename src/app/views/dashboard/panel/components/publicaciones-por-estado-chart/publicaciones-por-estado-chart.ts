import { Component, Input } from '@angular/core'
import { ChartConfiguration } from 'chart.js'
import { getColor } from '@/app/utils/string'
import { DestinoEstado } from '@/app/types'
import { Chartjs } from '@app/components/chartjs/chartjs'

const LABEL_POR_ESTADO: Record<DestinoEstado, string> = {
  borrador: 'Borrador',
  programado: 'Programado',
  pendiente: 'Pendiente',
  publicando: 'Publicando',
  publicado: 'Publicado',
  error: 'Error',
}

const ORDEN_ESTADOS: DestinoEstado[] = ['borrador', 'programado', 'pendiente', 'publicando', 'publicado', 'error']

@Component({
  selector: 'app-publicaciones-por-estado-chart',
  imports: [Chartjs],
  templateUrl: './publicaciones-por-estado-chart.html',
  styles: ``,
})
export class PublicacionesPorEstadoChart {
  @Input({ required: true }) publicacionesPorEstado!: Record<DestinoEstado, number>

  // Mismo criterio de "color por significado" que RendersPorEstadoChart —
  // borrador/pendiente comparten tono (ninguno arrancó a publicarse).
  private colorPorEstado(estado: DestinoEstado): string {
    switch (estado) {
      case 'borrador':
      case 'pendiente':
        return getColor('secondary')
      case 'programado':
        return getColor('info')
      case 'publicando':
        return getColor('warning')
      case 'publicado':
        return getColor('success')
      case 'error':
        return getColor('danger')
    }
  }

  getOptions = (): ChartConfiguration => ({
    type: 'bar',
    data: {
      labels: ORDEN_ESTADOS.map((e) => LABEL_POR_ESTADO[e]),
      datasets: [
        {
          label: 'Publicaciones',
          // 'programado' es un estado nuevo (brief de programación) — un
          // backend viejo puede mandar el objeto sin esa clave. `?? 0` en
          // vez de dejar pasar `undefined` a Chart.js (barra rota/NaN).
          data: ORDEN_ESTADOS.map((e) => this.publicacionesPorEstado[e] ?? 0),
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
