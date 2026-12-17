import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterLink } from '@angular/router'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PermisosService } from '@core/services/permisos.service'
import { PortadasAdminService } from '@core/services/portadas-admin.service'
import { PortadasService } from '@core/services/portadas.service'
import { PortadaConfig, ResumenPortada } from '@/app/types'

// Entrada al módulo. Muestra solo los medios con config activa: son los
// únicos que generan portada.
//
// No hay chip de "ya se envió hoy": esa bandera vive dentro del tablero de
// cada medio, y pedir 20 tableros haría que el backend recalcule 20
// selecciones de notas cada vez que alguien abre esta pantalla. Está pedido
// un GET /portadas/resumen en docs/backend-request-portadas-frontend.md.
@Component({
  selector: 'app-portadas-listado',
  imports: [FormsModule, RouterLink, Icon, PageBreadcrumb],
  templateUrl: './portadas-listado.html',
  styles: ``,
})
export class PortadasListado implements OnInit {
  configs = signal<PortadaConfig[]>([])
  // El resumen llega aparte porque tarda ~11 s (calcula `suficientes` por
  // medio). La tabla se dibuja con `configs`, que es inmediato, y los chips
  // aparecen cuando el resumen resuelve. Si falla, la tabla queda igual: el
  // chip es información extra, no un requisito.
  resumen = signal<Map<string, ResumenPortada>>(new Map())
  cargandoResumen = signal(true)

  loading = signal(true)
  error = signal('')
  texto = signal('')

  esAdmin = false

  activas = computed(() => this.configs().filter((c) => c.activa))

  // El backend ya manda nombre_pagina (desde 2026-08-04). Se conserva el id
  // como último recurso por si algún documento viejo no lo tiene.
  estadoDe(config: PortadaConfig): ResumenPortada | undefined {
    return this.resumen().get(config.pagina_id)
  }

  nombreDe(config: PortadaConfig): string {
    return config.nombre_pagina ?? config.pagina_id
  }

  visibles = computed(() => {
    const q = this.texto().trim().toLowerCase()
    if (!q) return this.activas()
    return this.activas().filter(
      (c) => this.nombreDe(c).toLowerCase().includes(q) || c.template_slug.toLowerCase().includes(q)
    )
  })

  constructor(
    private portadasAdmin: PortadasAdminService,
    private portadas: PortadasService,
    permisos: PermisosService
  ) {
    this.esAdmin = permisos.esAdmin()
  }

  ngOnInit(): void {
    this.cargar()
  }

  cargar(): void {
    this.loading.set(true)
    this.error.set('')
    this.cargarResumen()
    this.portadasAdmin.configs().subscribe({
      next: (configs) => {
        this.configs.set(configs)
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        // GET /portadas/configs es admin-only: un usuario con permiso
        // 'prensa' que no sea admin recibe 403 y no puede ver el listado.
        // Se dice explícitamente en vez de mostrar un error crudo.
        this.error.set(
          err.status === 403
            ? 'Necesitas permisos de administrador para ver la lista de medios con portada.'
            : 'No se pudo cargar la lista de medios.'
        )
        this.loading.set(false)
      },
    })
  }

  private cargarResumen(): void {
    this.cargandoResumen.set(true)
    this.portadas.resumen().subscribe({
      next: (filas) => {
        this.resumen.set(new Map(filas.map((f) => [f.pagina_id, f])))
        this.cargandoResumen.set(false)
      },
      error: () => this.cargandoResumen.set(false),
    })
  }
}
