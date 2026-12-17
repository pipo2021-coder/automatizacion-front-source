import { Component, Input } from '@angular/core'
import { ChartConfiguration } from 'chart.js'
import { getColor } from '@/app/utils/string'
import { Chartjs } from '@app/components/chartjs/chartjs'

@Component({
  selector: 'app-trabajos-por-dia-chart',
  imports: [Chartjs],
  templateUrl: './trabajos-por-dia-chart.html',
  styles: ``,
})
export class TrabajosPorDiaChart {
  @Input({ required: true }) serieDiaria!: Array<{ fecha: string; trabajos: number }>

  getOptions = (): ChartConfiguration => ({
    type: 'bar',
    data: {
      labels: this.serieDiaria.map((d) => d.fecha),
      datasets: [
        {
          label: 'Trabajos',
          data: this.serieDiaria.map((d) => d.trabajos),
          backgroundColor: getColor('primary'),
        },
      ],
    },
    options: {
      plugins: {
        legend: { display: false },
      },
    },
  })
}
