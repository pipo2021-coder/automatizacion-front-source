import { NgClass } from '@angular/common'
import { Component, computed, effect, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Icon } from '@app/components/icon/icon'
import { PaginaAvatar } from '@app/components/pagina-avatar/pagina-avatar'
import { Destino, RenderJob } from '@/app/types'
import { PlatformRow } from '../platform-row/platform-row'
import { HashtagsInput } from '../hashtags-input/hashtags-input'
import { esProgramable, esPublicableEnRender } from '../../publicar-trabajo-format'

@Component({
  selector: 'app-render-card',
  imports: [NgClass, FormsModule, Icon, PaginaAvatar, PlatformRow, HashtagsInput],
  templateUrl: './render-card.html',
  styles: `
    .render-card--selected { border-color: var(--theme-primary) !important; }

    .min-width-0 { min-width: 0; }
    .tracking-wide { letter-spacing: 0.02em; }

    .chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 0.25rem 0.55rem 0.25rem 0.45rem;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 700;
      flex-shrink: 0;
    }
    /* Colores de marca — misma excepción que platform-row.ts */
    .chip--fb { background: rgba(24, 119, 242, 0.12); color: #1877f2; }
    .chip--ig { background: rgba(214, 36, 159, 0.12); color: #d6249f; }
    .chip--off { background: var(--theme-tertiary-bg); color: var(--theme-body-color); opacity: 0.55; }
    .chip .dot { width: 6px; height: 6px; border-radius: 50%; }
    .dot--borrador { background: var(--theme-secondary); }
    .dot--programado { background: var(--theme-info); }
    .dot--pendiente { background: var(--theme-warning); }
    .dot--publicando { background: var(--theme-primary); animation: render-card-pulse 1.4s infinite; }
    .dot--publicado { background: var(--theme-success); }
    .dot--error { background: var(--theme-danger); }
    @keyframes render-card-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
  `,
})
export class RenderCard {
  render = input.required<RenderJob>()
  nombrePagina = input.required<string>()
  fbPageId = input.required<string>()
  destinos = input.required<Destino[]>()
  tipoTrabajo = input.required<'video' | 'imagen'>()
  expandido = input.required<boolean>()
  seleccionado = input.required<boolean>()
  procesandoIds = input<Set<string>>(new Set())
  ahora = input<Date>(new Date())

  toggle = output<void>()
  hover = output<void>()
  cambiarDestino = output<{ destinoId: string; cambios: Partial<Pick<Destino, 'incluido' | 'tipo_publicacion'>> }>()
  publicarDestino = output<string>()
  reintentarDestino = output<string>()
  eliminarDestino = output<string>()
  guardarCaption = output<{ caption: string; hashtags: string[] }>()
  publicarRender = output<void>()
  programarRender = output<void>()
  programarDestino = output<string>()
  publicarAhoraDestino = output<string>()
  reprogramarDestino = output<string>()
  cancelarProgramacionDestino = output<string>()

  // "Publicar render" suelta los borradores Y los programados del render
  // (brief §3.2) — a diferencia de "Publicar todo", que no toca programados.
  hayPublicables = computed(() => this.destinos().some((d) => esPublicableEnRender(d)))
  hayProgramables = computed(() => this.destinos().some((d) => esProgramable(d)))

  captionLocal = signal('')
  hashtagsLocal = signal<string[]>([])
  private editando = signal(false)

  destinoFacebook = computed(() => this.destinos().find((d) => d.plataforma === 'facebook'))
  destinoInstagram = computed(() => this.destinos().find((d) => d.plataforma === 'instagram'))
  // Modo 'directo' (y algún caso de línea gráfica): el backend genera 1
  // RenderJob por red en vez de 1 compartido — render().plataforma viene
  // seteado. Ahí esta card es de una sola red, no hay "otra red" que
  // mostrar como disponible/no disponible en la misma fila (esa vive en su
  // propia card hermana).
  destinoDeSuRed = computed(() => this.destinos().find((d) => d.plataforma === this.render().plataforma))

  constructor() {
    // Siembra el editor compartido desde el primer destino, salvo mientras
    // el usuario está escribiendo (evita que un refetch/evento de WS le
    // pise lo que está tipeando).
    effect(() => {
      const destinos = this.destinos()
      if (destinos.length === 0 || this.editando()) return
      const fuente = destinos[0]
      this.captionLocal.set(fuente.caption)
      this.hashtagsLocal.set(fuente.hashtags)
    })
  }

  onFocusCaption(): void {
    this.editando.set(true)
  }

  onBlurCaption(): void {
    this.editando.set(false)
    this.guardarCaption.emit({ caption: this.captionLocal(), hashtags: this.hashtagsLocal() })
  }

  onCambiarHashtags(nuevos: string[]): void {
    this.hashtagsLocal.set(nuevos)
    this.guardarCaption.emit({ caption: this.captionLocal(), hashtags: nuevos })
  }
}
