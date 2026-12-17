import { Component, DestroyRef, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { Subject, debounceTime } from 'rxjs'
import { HashtagsService } from '@core/services/hashtags.service'

const MAX_HASHTAGS = 10
const DEBOUNCE_BUSQUEDA_MS = 300

// Editor de chips de hashtags, 100% nativo (sin Choices.js). Se reemplazó la
// librería porque en móvil no dejaba escribir un hashtag nuevo: solo ofrecía
// el dropdown de autocompletar y dependía de la tecla Enter del teclado
// virtual para confirmar, que casi nunca dispara bien en celular. Acá se
// puede agregar de 3 formas redundantes — espacio/coma/Enter, el botón
// "Agregar", o tocar una sugerencia — así que no hay una sola vía frágil.
//
// Contrato idéntico al que consumían RenderCard y TopBarPublicacion
// (value: string[] in, cambio: string[] out), así que el reemplazo es
// in-place. Los chips se renderizan directo desde value() y `cambio` solo se
// emite dentro de un handler de usuario — por eso una actualización
// programática de value() (herencia en vivo del campo compartido) nunca
// produce una emisión espuria que el padre interpretaría como edición manual
// (el bug que las banderas `sincronizando`/`ultimoEmitido` tapaban antes).
@Component({
  selector: 'app-hashtags-input',
  imports: [],
  templateUrl: './hashtags-input.html',
  styles: `
    .hashtags-input {
      position: relative;
    }
    .chips-wrap {
      min-height: 38px;
      height: auto;
      cursor: text;
    }
    .tag-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 0.15rem 0.2rem 0.15rem 0.5rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      line-height: 1.2;
      background: var(--theme-primary-bg-subtle);
      color: var(--theme-primary);
      max-width: 100%;
    }
    .tag-chip span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tag-x {
      border: none;
      background: transparent;
      color: inherit;
      opacity: 0.7;
      font-size: 1rem;
      line-height: 1;
      padding: 0 0.15rem;
      cursor: pointer;
      flex-shrink: 0;
    }
    .tag-x:hover {
      opacity: 1;
    }
    .tag-field {
      border: none;
      outline: none;
      background: transparent;
      color: var(--theme-body-color);
      flex: 1 1 6rem;
      min-width: 6rem;
      font-size: 0.8125rem;
      padding: 0.15rem 0;
    }
    .sugerencias-dropdown {
      position: absolute;
      z-index: 1000;
      left: 0;
      right: 0;
      margin-top: 2px;
      background: var(--theme-secondary-bg);
      border: 1px solid var(--theme-border-color);
      border-radius: 7px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
      max-height: 210px;
      overflow-y: auto;
    }
    .sugerencia-item {
      display: block;
      width: 100%;
      text-align: left;
      border: none;
      background: transparent;
      color: var(--theme-body-color);
      padding: 0.45rem 0.7rem;
      font-size: 0.8125rem;
      cursor: pointer;
    }
    .sugerencia-item:hover,
    .sugerencia-item:focus {
      background: var(--theme-primary-bg-subtle);
      color: var(--theme-primary);
    }
  `,
})
export class HashtagsInput {
  private hashtagsService = inject(HashtagsService)
  private destroyRef = inject(DestroyRef)
  private inputRef = viewChild<ElementRef<HTMLInputElement>>('input')

  value = input.required<string[]>()
  cambio = output<string[]>()

  texto = signal('')
  sugerencias = signal<string[]>([])
  mostrarSugerencias = signal(false)

  lleno = computed(() => this.value().length >= MAX_HASHTAGS)

  private busqueda$ = new Subject<string>()

  constructor() {
    this.busqueda$.pipe(debounceTime(DEBOUNCE_BUSQUEDA_MS), takeUntilDestroyed(this.destroyRef)).subscribe((q) => {
      if (!q.trim()) {
        this.sugerencias.set([])
        return
      }
      this.hashtagsService.buscar(q).subscribe({
        next: (resultado) => this.sugerencias.set(this.filtrarSugerencias(resultado)),
        error: () => this.sugerencias.set([]),
      })
    })
  }

  onInput(valor: string): void {
    this.texto.set(valor)
    this.mostrarSugerencias.set(true)
    this.busqueda$.next(valor)
  }

  onKeydown(evento: KeyboardEvent): void {
    if (evento.key === 'Enter' || evento.key === ',' || evento.key === ' ') {
      // Espacio/coma/Enter confirman el hashtag en curso — un hashtag es un
      // solo token, así que el espacio nunca va adentro del término.
      evento.preventDefault()
      this.agregar(this.texto())
      return
    }
    if (evento.key === 'Backspace' && this.texto() === '' && this.value().length > 0) {
      this.quitar(this.value()[this.value().length - 1])
    }
  }

  agregarDesdeBoton(): void {
    this.agregar(this.texto())
    this.inputRef()?.nativeElement.focus()
  }

  seleccionarSugerencia(sugerencia: string): void {
    this.agregar(sugerencia)
    this.inputRef()?.nativeElement.focus()
  }

  enfocar(): void {
    this.inputRef()?.nativeElement.focus()
  }

  onBlur(): void {
    // Se esconde con un pequeño delay para que el mousedown sobre una
    // sugerencia (o el botón) llegue a ejecutarse antes de que el dropdown
    // desaparezca.
    setTimeout(() => this.mostrarSugerencias.set(false), 150)
  }

  quitar(tag: string): void {
    this.cambio.emit(this.value().filter((t) => t !== tag))
  }

  private agregar(bruto: string): void {
    const tag = this.normalizar(bruto)
    this.texto.set('')
    this.sugerencias.set([])
    if (!tag) return
    if (this.value().length >= MAX_HASHTAGS) return
    if (this.value().includes(tag)) return
    this.cambio.emit([...this.value(), tag])
  }

  private filtrarSugerencias(resultado: string[]): string[] {
    const yaElegidos = new Set(this.value())
    const vistos = new Set<string>()
    const salida: string[] = []
    for (const bruto of resultado) {
      const tag = this.normalizar(bruto)
      if (!tag || yaElegidos.has(tag) || vistos.has(tag)) continue
      vistos.add(tag)
      salida.push(tag)
    }
    return salida
  }

  // Un hashtag es un solo token con un único '#' inicial: se quitan espacios
  // internos y '#' repetidos. Devuelve '' si no queda nada (input vacío o
  // solo símbolos de separación) — el llamador no agrega nada en ese caso.
  private normalizar(bruto: string): string {
    const sinEspacios = bruto.trim().replace(/\s+/g, '')
    const sinNumeral = sinEspacios.replace(/^#+/, '')
    return sinNumeral ? `#${sinNumeral}` : ''
  }
}
