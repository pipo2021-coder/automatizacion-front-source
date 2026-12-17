import { DatePipe } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, signal } from '@angular/core'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { DashboardService } from '@core/services/dashboard.service'
import { DashboardResponse } from '@/app/types'
import { SeccionDashboardCard } from './components/seccion-dashboard/seccion-dashboard'
import { SaludPaginasCard } from './components/salud-paginas/salud-paginas'

@Component({
  selector: 'app-panel',
  imports: [DatePipe, Icon, PageBreadcrumb, SeccionDashboardCard, SaludPaginasCard],
  templateUrl: './panel.html',
  styles: ``,
})
export class Panel implements OnInit {
  data = signal<DashboardResponse | null>(null)
  loading = signal(true)
  error = signal('')
  actualizadoEn = signal<Date | null>(null)

  constructor(private dashboardService: DashboardService) {}

  ngOnInit(): void {
    this.cargar()
  }

  reintentar(): void {
    this.cargar()
  }

  private cargar(): void {
    this.loading.set(true)
    this.error.set('')

    this.dashboardService.obtenerDashboard().subscribe({
      next: (data) => {
        this.data.set(data)
        this.actualizadoEn.set(new Date())
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set('No se pudo cargar el dashboard. Vuelve a intentarlo más tarde.')
        this.loading.set(false)
      },
    })
  }
}
