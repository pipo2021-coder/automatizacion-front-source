import { DatePipe } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { CustomPagination } from '@app/components/custom-pagination/custom-pagination'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { TAMANO_PAGINA, paginaValida, rangoTexto } from '@core/paginacion'
import { PublicacionesService } from '@core/services/publicaciones.service'
import { claseEstadoDestino } from '@/app/views/dashboard/panel/dashboard-format'
import { DestinoEstado, DestinosResumen, TrabajoPublicacionesResumen } from '@/app/types'

const LARGO_MAX_DESCRIPCION = 80

const LABEL_POR_ESTADO: Record<DestinoEstado, string> = {
  borrador: 'borrador',
  programado: 'programado',
  pendiente: 'pendiente',
  publicando: 'publicando',
  publicado: 'publicado',
  error: 'error',
}

// Orden de lectura: lo que necesita atención primero (error, en curso,
// en cola), lo estable después (borrador, publicado).
const ORDEN_ESTADOS: DestinoEstado[] = ['error', 'publicando', 'pendiente', 'programado', 'borrador', 'publicado']

@Component({
  selector: 'app-mis-publicaciones',
  imports: [DatePipe, RouterLink, CustomPagination, Icon, PageBreadcrumb],
  templateUrl: './mis-publicaciones.html',
  styles: ``,
})
export class MisPublicaciones implements OnInit {
  trabajos = signal<TrabajoPublicacionesResumen[]>([])
  loading = signal(true)
  error = signal('')

  // Paginación server-side (?page&limit → { items, total, page, limit }).
  readonly tamanoPagina = TAMANO_PAGINA
  pagina = signal(1)
  total = signal(0)

  rango = computed(() => rangoTexto(this.pagina(), this.total(), this.tamanoPagina))

  claseEstadoDestino = claseEstadoDestino

  constructor(private publicacionesService: PublicacionesService) {}

  ngOnInit(): void {
    this.cargar()
  }

  reintentar(): void {
    this.cargar()
  }

  irAPagina(pagina: number): void {
    if (pagina === this.pagina()) return
    this.pagina.set(pagina)
    this.cargar()
  }

  private cargar(): void {
    this.loading.set(true)
    this.error.set('')

    this.publicacionesService.listarResumenPaginado(this.pagina(), this.tamanoPagina).subscribe({
      next: (respuesta) => {
        this.trabajos.set(respuesta.items)
        this.total.set(respuesta.total)
        this.loading.set(false)

        // La página quedó vacía porque el total se achicó — volvemos a la
        // última con contenido en vez de mostrar la tabla en blanco.
        const corregida = paginaValida(this.pagina(), respuesta.total, this.tamanoPagina)
        if (corregida !== this.pagina()) this.irAPagina(corregida)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set('No se pudieron cargar las publicaciones. Vuelve a intentarlo más tarde.')
        this.loading.set(false)
      },
    })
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

  iconoTipo(tipo: TrabajoPublicacionesResumen['tipo']): string {
    return tipo === 'video' ? 'video' : 'image'
  }

  tipoBadgeClass(tipo: TrabajoPublicacionesResumen['tipo']): string {
    return tipo === 'video' ? 'bg-info-subtle text-info' : 'bg-primary-subtle text-primary'
  }

  estadosConConteo(resumen: DestinosResumen): Array<{ estado: DestinoEstado; conteo: number }> {
    return ORDEN_ESTADOS.map((estado) => ({ estado, conteo: resumen[estado] ?? 0 })).filter((e) => e.conteo > 0)
  }

  labelEstado(estado: DestinoEstado): string {
    return LABEL_POR_ESTADO[estado]
  }
}
