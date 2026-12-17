import { DatePipe } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { CustomPagination } from '@app/components/custom-pagination/custom-pagination'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { TAMANO_PAGINA, paginaValida, rangoTexto } from '@core/paginacion'
import { TrabajosService } from '@core/services/trabajos.service'
import { TrabajosProgresoService } from '@core/services/trabajos-progreso.service'
import { Trabajo } from '@/app/types'

const LARGO_MAX_DESCRIPCION = 80

@Component({
  selector: 'app-mis-trabajos',
  imports: [DatePipe, RouterLink, CustomPagination, Icon, PageBreadcrumb],
  templateUrl: './mis-trabajos.html',
  styles: ``,
})
export class MisTrabajos implements OnInit {
  trabajos = signal<Trabajo[]>([])
  loading = signal(true)
  error = signal('')

  // Paginación server-side: el backend acepta ?page&limit y devuelve
  // { items, total, page, limit }. Solo se descarga la página visible, no
  // el historial entero.
  readonly tamanoPagina = TAMANO_PAGINA
  pagina = signal(1)
  total = signal(0)

  rango = computed(() => rangoTexto(this.pagina(), this.total(), this.tamanoPagina))

  constructor(
    private trabajosService: TrabajosService,
    private trabajosProgresoService: TrabajosProgresoService
  ) {}

  ngOnInit(): void {
    this.cargarTrabajos()
  }

  private cargarTrabajos(): void {
    this.loading.set(true)
    this.error.set('')

    this.trabajosService.listarTrabajosPaginado(this.pagina(), this.tamanoPagina).subscribe({
      next: (respuesta) => {
        this.trabajos.set(respuesta.items)
        this.total.set(respuesta.total)
        this.loading.set(false)

        // Si la página pedida quedó vacía porque el total se achicó (se
        // borraron trabajos desde otra pestaña), volvemos a la última con
        // contenido en vez de mostrar una tabla en blanco.
        const corregida = paginaValida(this.pagina(), respuesta.total, this.tamanoPagina)
        if (corregida !== this.pagina()) this.irAPagina(corregida)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set('No se pudieron cargar los trabajos. Vuelve a intentarlo más tarde.')
        this.loading.set(false)
      },
    })
  }

  irAPagina(pagina: number): void {
    if (pagina === this.pagina()) return
    this.pagina.set(pagina)
    this.cargarTrabajos()
  }

  reintentar(): void {
    this.cargarTrabajos()
  }

  descripcionTruncada(descripcion: string): string {
    if (!descripcion) {
      return '(sin descripción)'
    }
    if (descripcion.length <= LARGO_MAX_DESCRIPCION) {
      return descripcion
    }
    return descripcion.slice(0, LARGO_MAX_DESCRIPCION).trimEnd() + '…'
  }

  iconoTipo(tipo: Trabajo['tipo']): string {
    return tipo === 'video' ? 'video' : 'image'
  }

  tipoBadgeClass(tipo: Trabajo['tipo']): string {
    return tipo === 'video' ? 'bg-info-subtle text-info' : 'bg-primary-subtle text-primary'
  }

  estadoBadgeClass(estado: Trabajo['estado_general']): string {
    if (estado === 'completo') return 'bg-success-subtle text-success'
    if (estado === 'error_descarga' || estado === 'error_generando_textos') return 'bg-danger-subtle text-danger'
    return 'bg-warning-subtle text-warning'
  }

  estadoLabel(estado: Trabajo['estado_general']): string {
    const labels: Record<Trabajo['estado_general'], string> = {
      descargando: 'Descargando',
      error_descarga: 'Error de descarga',
      generando_textos: 'Generando textos',
      procesando: 'Procesando',
      completo: 'Completo',
      error_generando_textos: 'Error de textos',
    }
    return labels[estado]
  }

  progresoDe(trabajoId: string) {
    return this.trabajosProgresoService.trabajosCorriendo().get(trabajoId) ?? null
  }
}
