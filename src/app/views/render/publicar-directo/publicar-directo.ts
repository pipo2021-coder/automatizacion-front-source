import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, effect, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { FiltroRegiones } from '@app/components/filtro-regiones/filtro-regiones'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginaAvatar } from '@app/components/pagina-avatar/pagina-avatar'
import { VentanaProgramacion } from '@app/components/ventana-programacion/ventana-programacion'
import { HashtagsInput } from '../publicar-trabajo/components/hashtags-input/hashtags-input'
import { aplicarCambioDeRegiones, diffRegiones, filtrarPorRegiones, regionesDisponiblesDe } from '@core/paginas-region-filtro'
import { PaginasService } from '@core/services/paginas.service'
import { TrabajosService } from '@core/services/trabajos.service'
import { TrabajosProgresoService } from '@core/services/trabajos-progreso.service'
import { validarUrlOrigen } from '@core/url-origen'
import { Pagina } from '@/app/types'
import { Ventana } from '@/app/core/programacion/ventana'
import { environment } from '@/environments/environment'
import {
  contarDestinosDirectos,
  esPublicableFormulario,
  esPublicableFormularioDesdeUrl,
  permiteHoraExactaDirecta,
  resolverCaption,
  resolverHashtags,
} from './publicar-directo-format'

type OverridePagina = { caption?: string; hashtags?: string[] }

@Component({
  selector: 'app-publicar-directo',
  imports: [FormsModule, FiltroRegiones, Icon, PageBreadcrumb, PaginaAvatar, HashtagsInput, VentanaProgramacion],
  templateUrl: './publicar-directo.html',
  styles: ``,
})
export class PublicarDirecto implements OnInit {
  paginas = signal<Pagina[]>([])
  loadingPaginas = signal(true)
  paginasError = signal('')

  // Origen del contenido a publicar: archivo subido o link de un post
  // (TikTok/FB/IG, solo video). Regla dura: archivo XOR link — cambiar de
  // modo limpia el otro (ver setOrigen()).
  origen = signal<'archivo' | 'link'>('archivo')
  url = signal('')
  urlValida = computed(() => validarUrlOrigen(this.url()).valida)

  selectedFile = signal<File | null>(null)
  selectedPaginaIds = signal<Set<string>>(new Set())

  captionCompartido = signal('')
  hashtagsCompartidos = signal<string[]>([])

  overrides = signal<Record<string, OverridePagina>>({})
  paginaEnEdicion = signal<string | null>(null)

  validationError = signal('')
  submitError = signal('')
  submitting = signal(false)

  // Mismo filtro acumulativo por región que create-render (`region` es
  // opcional en el backend — si ninguna página lo trae, el filtro no se
  // muestra). Acá no hay filtro por formato/aspect-ratio: no hay render.
  regionesSeleccionadas = signal<Set<string>>(new Set())

  private regionesPrevias = new Set<string>()

  regionesDisponibles = computed(() => regionesDisponiblesDe(this.paginas()))

  paginasFiltradas = computed(() => filtrarPorRegiones(this.paginas(), this.regionesSeleccionadas()))

  // Programación (brief §3.2 bis): 'ahora' publica al instante (como
  // siempre), 'programar' deja los destinos en 'programado' dentro de la
  // ventana. Detrás de su propio flag — ver environment.ts.
  programacionHabilitada = environment.programacionDirectaHabilitada
  modo = signal<'ahora' | 'programar'>('ahora')
  ventana = signal<Ventana | null>(null)

  private paginasElegidas = computed(() => {
    const ids = this.selectedPaginaIds()
    return this.paginas().filter((p) => ids.has(p._id))
  })

  // El backend reparte un destino por red de cada página, no uno por página:
  // el mínimo de la ventana depende de esto.
  destinosAProgramar = computed(() => contarDestinosDirectos(this.paginasElegidas()))
  permiteHoraExacta = computed(() => permiteHoraExactaDirecta(this.paginasElegidas()))

  // Método, no computed: el flag no es un signal. Defensivo como en
  // nota-prensa-crear — con el flag apagado nunca se programa, quede como
  // quede `modo`.
  programando(): boolean {
    return this.programacionHabilitada && this.modo() === 'programar'
  }

  puedePublicar = computed(() => {
    const paginasIds = Array.from(this.selectedPaginaIds())
    const captionCompartido = this.captionCompartido()
    const hashtagsCompartidos = this.hashtagsCompartidos()

    if (this.origen() === 'link') {
      return esPublicableFormularioDesdeUrl({
        url: this.url(),
        urlValida: this.urlValida(),
        paginasIds,
        captionCompartido,
        hashtagsCompartidos,
      })
    }

    return esPublicableFormulario({
      archivo: this.selectedFile(),
      paginasIds,
      captionCompartido,
      hashtagsCompartidos,
    })
  })

  constructor(
    private paginasService: PaginasService,
    private trabajosService: TrabajosService,
    private trabajosProgresoService: TrabajosProgresoService,
    private router: Router
  ) {
    // Sumar una región marca sus páginas, sacarla las desmarca — solo el
    // delta, sin pisar lo tildado a mano (mismo criterio que create-render).
    effect(() => {
      const actuales = this.regionesSeleccionadas()
      const { agregadas, quitadas } = diffRegiones(this.regionesPrevias, actuales)
      this.regionesPrevias = new Set(actuales)
      if (!agregadas.length && !quitadas.length) return

      this.selectedPaginaIds.set(
        aplicarCambioDeRegiones({
          seleccionActual: untracked(this.selectedPaginaIds),
          paginasVisibles: this.paginasFiltradas(),
          todasLasPaginas: this.paginas(),
          agregadas,
          quitadas,
        })
      )
    })

    // Si un filtro oculta una página ya elegida, la sacamos de la selección
    // (y de sus overrides) para no mandar un _id que el usuario ya no ve.
    effect(() => {
      const visibles = new Set(this.paginasFiltradas().map((p) => p._id))
      const actuales = this.selectedPaginaIds()
      const filtradas = new Set([...actuales].filter((id) => visibles.has(id)))
      if (filtradas.size !== actuales.size) {
        this.selectedPaginaIds.set(filtradas)
        for (const id of actuales) {
          if (!filtradas.has(id)) untracked(() => this.quitarOverride(id))
        }
      }
    })
  }

  ngOnInit(): void {
    this.paginasService.getPaginasModoDirecto().subscribe({
      next: (paginas) => {
        this.paginas.set(paginas)
        this.loadingPaginas.set(false)
      },
      error: () => {
        this.paginasError.set('No se pudieron cargar las páginas. Vuelve a intentarlo más tarde.')
        this.loadingPaginas.set(false)
      },
    })
  }

  isSelected(id: string): boolean {
    return this.selectedPaginaIds().has(id)
  }

  togglePagina(id: string, checked: boolean): void {
    const next = new Set(this.selectedPaginaIds())
    if (checked) {
      next.add(id)
    } else {
      next.delete(id)
      this.quitarOverride(id)
    }
    this.selectedPaginaIds.set(next)
  }

  // Opera sobre las páginas visibles (paginasFiltradas), no sobre paginas()
  // completo — con un filtro activo, "todas" = todas las que matchean ese
  // filtro, no las que están ocultas (mismo criterio que create-render).
  todasSeleccionadas(): boolean {
    const visibles = this.paginasFiltradas()
    return visibles.length > 0 && visibles.every((p) => this.selectedPaginaIds().has(p._id))
  }

  toggleTodas(checked: boolean): void {
    this.selectedPaginaIds.set(checked ? new Set(this.paginasFiltradas().map((p) => p._id)) : new Set())
    if (!checked) this.overrides.set({})
  }

  private valoresUnicos(getter: (p: Pagina) => string | undefined): string[] {
    const valores = new Set(this.paginas().map(getter).filter((v): v is string => !!v))
    return [...valores].sort()
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement
    this.selectedFile.set(input.files?.[0] ?? null)
  }

  onDrop(event: DragEvent): void {
    event.preventDefault()
    const file = event.dataTransfer?.files?.[0]
    if (file) this.selectedFile.set(file)
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault()
  }

  removeFile(): void {
    this.selectedFile.set(null)
  }

  // Archivo XOR link: pasar a 'link' limpia el archivo ya elegido; volver a
  // 'archivo' limpia la url pegada.
  setOrigen(origen: 'archivo' | 'link'): void {
    this.origen.set(origen)
    if (origen === 'link') {
      this.selectedFile.set(null)
    } else {
      this.url.set('')
    }
  }

  formatFileSize(bytes: number): string {
    const kb = bytes / 1024
    const mb = kb / 1024
    if (mb >= 1) return `${mb.toFixed(2)} MB`
    return `${kb.toFixed(2)} KB`
  }

  captionDe(paginaId: string): string {
    return resolverCaption(paginaId, this.captionCompartido(), this.overrides())
  }

  hashtagsDe(paginaId: string): string[] {
    return resolverHashtags(paginaId, this.hashtagsCompartidos(), this.overrides())
  }

  tienePersonalizacion(paginaId: string): boolean {
    return paginaId in this.overrides()
  }

  // Al abrir el editor de una página por primera vez, se siembra con el
  // valor compartido actual (mismo patrón que render-card.ts en
  // publicar-trabajo) — desde ahí deja de heredar en vivo.
  editarPagina(paginaId: string): void {
    if (!(paginaId in this.overrides())) {
      this.overrides.update((actual) => ({
        ...actual,
        [paginaId]: { caption: this.captionCompartido(), hashtags: [...this.hashtagsCompartidos()] },
      }))
    }
    this.paginaEnEdicion.set(paginaId)
  }

  cerrarEdicion(): void {
    this.paginaEnEdicion.set(null)
  }

  quitarOverride(paginaId: string): void {
    this.overrides.update((actual) => {
      const restante = { ...actual }
      delete restante[paginaId]
      return restante
    })
    if (this.paginaEnEdicion() === paginaId) this.paginaEnEdicion.set(null)
  }

  onCaptionOverrideChange(paginaId: string, caption: string): void {
    this.overrides.update((actual) => ({ ...actual, [paginaId]: { ...actual[paginaId], caption } }))
  }

  onHashtagsOverrideChange(paginaId: string, hashtags: string[]): void {
    this.overrides.update((actual) => ({ ...actual, [paginaId]: { ...actual[paginaId], hashtags } }))
  }

  onSubmit(): void {
    this.validationError.set('')
    this.submitError.set('')

    if (this.origen() === 'link' && !this.urlValida()) {
      this.validationError.set('El link debe ser de TikTok, Facebook o Instagram.')
      return
    }

    if (!this.puedePublicar()) {
      this.validationError.set('Sube un archivo, elige al menos una página, y completa caption y hashtags compartidos.')
      return
    }

    let ventana: Ventana | undefined
    if (this.programando()) {
      const v = this.ventana()
      if (!v) {
        this.validationError.set('Elige una ventana de programación válida.')
        return
      }
      ventana = v
    }

    const paginasIds = Array.from(this.selectedPaginaIds())
    const overridesActivos: Record<string, OverridePagina> = {}
    for (const id of paginasIds) {
      if (id in this.overrides()) overridesActivos[id] = this.overrides()[id]
    }

    this.submitting.set(true)

    const publicar$ =
      this.origen() === 'link'
        ? this.trabajosService.crearTrabajoDirectoDesdeUrl(
            this.url().trim(),
            paginasIds,
            this.captionCompartido(),
            this.hashtagsCompartidos(),
            overridesActivos,
            ventana
          )
        : this.trabajosService.crearTrabajoDirecto(
            this.selectedFile()!,
            paginasIds,
            this.captionCompartido(),
            this.hashtagsCompartidos(),
            overridesActivos,
            ventana
          )

    publicar$.subscribe({
      next: (trabajo) => {
        this.submitting.set(false)
        this.trabajosProgresoService.registrarTrabajoNuevo(trabajo)
        this.router.navigate(['/trabajos', trabajo._id])
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false)
        if (err.status === 400) {
          const message = Array.isArray(err.error?.message) ? err.error.message.join(', ') : err.error?.message
          this.submitError.set(message || 'El archivo no es válido, o alguna página no tiene ninguna red configurada.')
        } else if (err.status === 503) {
          this.submitError.set('El servidor no pudo encolar la publicación (servicio de colas caído). No se creó nada — puedes reintentar.')
        } else {
          this.submitError.set('Ocurrió un error inesperado. Inténtalo de nuevo.')
        }
      },
    })
  }
}
