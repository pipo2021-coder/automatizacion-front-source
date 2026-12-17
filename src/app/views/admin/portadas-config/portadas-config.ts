import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginasService } from '@core/services/paginas.service'
import { PortadasAdminService } from '@core/services/portadas-admin.service'
import { Pagina, PortadaConfig, PortadaTemplate } from '@/app/types'
import { forkJoin } from 'rxjs'

// Una fila de la tabla: la página, más lo que diga su config (si tiene).
type FilaConfig = {
  paginaId: string
  nombre: string
  templateSlug: string
  activa: boolean
  guardando: boolean
  guardado: boolean
  error: string
}

// Tabla de medios × diseño. Hace falta el listado completo de páginas además
// de las configs: sin él no se le puede asignar diseño a un medio que
// todavía no tiene config.
@Component({
  selector: 'app-portadas-config',
  imports: [FormsModule, PageBreadcrumb],
  templateUrl: './portadas-config.html',
  styles: ``,
})
export class PortadasConfig implements OnInit {
  templates = signal<PortadaTemplate[]>([])
  filas = signal<FilaConfig[]>([])
  loading = signal(true)
  error = signal('')
  texto = signal('')

  visibles = computed(() => {
    const q = this.texto().trim().toLowerCase()
    if (!q) return this.filas()
    return this.filas().filter((f) => f.nombre.toLowerCase().includes(q))
  })

  constructor(
    private portadasAdmin: PortadasAdminService,
    private paginas: PaginasService
  ) {}

  ngOnInit(): void {
    forkJoin({
      templates: this.portadasAdmin.templates(),
      configs: this.portadasAdmin.configs(),
      paginas: this.paginas.getPaginasIncluirIncompletas(),
    }).subscribe({
      next: ({ templates, configs, paginas }) => {
        this.templates.set(templates)
        this.filas.set(this.armarFilas(paginas, configs))
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(
          err.status === 403 ? 'Solo un administrador puede configurar portadas.' : 'No se pudo cargar la configuración.'
        )
        this.loading.set(false)
      },
    })
  }

  // Merge por pagina_id: las páginas sin config arrancan sin diseño y en
  // inactivo.
  private armarFilas(paginas: Pagina[], configs: PortadaConfig[]): FilaConfig[] {
    const porPagina = new Map(configs.map((c) => [c.pagina_id, c]))
    return paginas
      .map((pagina) => {
        const config = porPagina.get(pagina._id)
        return {
          paginaId: pagina._id,
          nombre: pagina.nombre,
          templateSlug: config?.template_slug ?? '',
          activa: config?.activa ?? false,
          guardando: false,
          guardado: false,
          error: '',
        }
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
  }

  actualizarFila(paginaId: string, cambios: Partial<FilaConfig>): void {
    this.filas.update((filas) => filas.map((f) => (f.paginaId === paginaId ? { ...f, ...cambios, guardado: false } : f)))
  }

  // Los dos campos son obligatorios en el backend: no se puede guardar una
  // fila sin diseño elegido.
  guardar(fila: FilaConfig): void {
    if (!fila.templateSlug) {
      this.actualizarFila(fila.paginaId, { error: 'Elige un diseño antes de guardar.' })
      return
    }

    this.actualizarFila(fila.paginaId, { guardando: true, error: '' })
    this.portadasAdmin.guardarConfig(fila.paginaId, fila.templateSlug, fila.activa).subscribe({
      next: () => this.actualizarFila(fila.paginaId, { guardando: false, guardado: true }),
      error: (err: HttpErrorResponse) =>
        this.actualizarFila(fila.paginaId, {
          guardando: false,
          error: err.status === 404 ? 'Esa página ya no existe.' : 'No se pudo guardar.',
        }),
    })
  }

  etiquetaTemplate(template: PortadaTemplate): string {
    const nombre = template.nombre ?? template.slug
    return template.total_slots ? `${nombre} (${template.total_slots} espacios)` : nombre
  }
}
