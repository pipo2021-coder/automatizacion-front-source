import { Component, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { HashtagsInput } from '../hashtags-input/hashtags-input'

@Component({
  selector: 'app-top-bar-publicacion',
  imports: [FormsModule, HashtagsInput],
  templateUrl: './top-bar-publicacion.html',
  styles: `
    .progress-track {
      height: 7px;
      border-radius: 999px;
      background: var(--theme-tertiary-bg);
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--theme-primary);
    }

    .segmented-global {
      display: inline-flex;
      width: 100%;
      border: 1px solid var(--theme-border-color);
      border-radius: 7px;
      overflow: hidden;
    }
    .segmented-global button {
      flex: 1;
      border: none;
      background: var(--theme-body-bg);
      color: var(--theme-body-color);
      opacity: 0.65;
      padding: 0.3rem 0.6rem;
      font-size: 0.78rem;
      font-weight: 600;
    }
    .segmented-global button.active {
      background: var(--theme-primary-bg-subtle);
      color: var(--theme-primary);
      opacity: 1;
    }
    .segmented-global button:disabled {
      cursor: not-allowed;
      opacity: 0.35;
    }
  `,
})
export class TopBarPublicacion {
  totalPublicables = input.required<number>()
  totalProgramables = input(0)
  hayProgramados = input(false)
  // Guarda contra doble click: mientras el DELETE de cancelar-programación
  // está en vuelo, el botón se deshabilita (ver PublicarTrabajo.cancelandoProgramacionTrabajo).
  cancelandoProgramacion = input(false)
  publicandoTodo = input(false)
  generandoCaptions = input(false)
  progresoCompletados = input(0)
  progresoTotal = input(0)
  tipoTrabajo = input.required<'video' | 'imagen'>()
  // Tipo compartido por TODOS los destinos en borrador: 'post'/'reel' si
  // todos coinciden, 'mixto' si hay de los dos, null si no hay borradores.
  // Solo prende el botón correspondiente; 'mixto'/null no prenden ninguno.
  tipoGlobalActual = input<'post' | 'reel' | 'mixto' | null>(null)

  // Se emite en cada cambio — el padre decide qué renders todavía heredan
  // este valor (los que el usuario no desvinculó editando su propio
  // caption/hashtags) y persiste con debounce, ver PublicarTrabajo.onCambioCompartido.
  cambioCompartido = output<{ caption: string; hashtags: string[] }>()
  publicarTodo = output<void>()
  programarTodo = output<void>()
  cancelarProgramacion = output<void>()
  generarCaptions = output<{ caption: string; hashtags: string[]; tono?: 'serio' | 'informal' }>()
  // Aplica el tipo elegido (Post/Reel) a todos los destinos en borrador de
  // una vez — cada fila sigue pudiendo ajustarse individual después.
  cambioTipoGlobal = output<'post' | 'reel'>()

  onCambioTipoGlobal(tipo: 'post' | 'reel'): void {
    if (tipo === 'reel' && this.tipoTrabajo() === 'imagen') return
    this.cambioTipoGlobal.emit(tipo)
  }

  captionCompartido = signal('')
  hashtagsCompartido = signal<string[]>([])
  // Tono para "Generar captions" — independiente del tono usado al crear el
  // trabajo (create-render), el usuario puede regenerar en un tono distinto.
  tono = signal<'serio' | 'informal'>('informal')

  onCambiarCaption(valor: string): void {
    this.captionCompartido.set(valor)
    this.emitirCambio()
  }

  onCambiarHashtags(valor: string[]): void {
    this.hashtagsCompartido.set(valor)
    this.emitirCambio()
  }

  private emitirCambio(): void {
    this.cambioCompartido.emit({ caption: this.captionCompartido(), hashtags: this.hashtagsCompartido() })
  }

  onGenerarCaptions(): void {
    const tono = this.tono() === 'serio' ? 'serio' : undefined
    this.generarCaptions.emit({ caption: this.captionCompartido(), hashtags: this.hashtagsCompartido(), tono })
  }
}
