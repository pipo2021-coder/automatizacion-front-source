import { Component, computed, input, signal } from '@angular/core'
import { Router } from '@angular/router'
import { Icon } from '@app/components/icon/icon'
import { Pagina, RenderJob } from '@/app/types'

type FilaPublicacion = {
  paginaId: string
  nombre: string
  tieneFacebook: boolean
  tieneInstagram: boolean
}

@Component({
  selector: 'app-publish-widget',
  imports: [Icon],
  templateUrl: './publish-widget.html',
  styles: `
    .publish-widget {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 1060;
      background: var(--theme-body-bg);
      border-top: 2px solid var(--theme-primary);
      box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.12);
    }

    .publish-widget__tabla {
      max-height: 240px;
      overflow-y: auto;
      border-bottom: 1px solid var(--theme-border-color);
    }
  `,
})
export class PublishWidget {
  renders = input.required<RenderJob[]>()
  paginasPorId = input.required<Map<string, Pagina>>()
  trabajoId = input.required<string>()

  expandido = signal(false)

  rendersAceptados = computed(() => this.renders().filter((r) => r.estado === 'aceptado'))

  filas = computed<FilaPublicacion[]>(() =>
    this.rendersAceptados().map((render) => {
      const pagina = this.paginasPorId().get(render.pagina_id)
      return {
        paginaId: render.pagina_id,
        nombre: pagina?.nombre ?? render.pagina_id,
        tieneFacebook: !!pagina?.fb_page_id,
        tieneInstagram: !!pagina?.ig_business_id,
      }
    })
  )

  constructor(private router: Router) {}

  toggleExpandido(): void {
    this.expandido.update((actual) => !actual)
  }

  publicar(): void {
    this.router.navigate(['/trabajos', this.trabajoId(), 'publicar'])
  }
}
