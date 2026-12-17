import { DatePipe, NgClass } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnDestroy, OnInit, Signal, TemplateRef, computed, effect, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router } from '@angular/router'
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { CATEGORIAS_WORDPRESS, NotasPrensaService } from '@core/services/notas-prensa.service'
import { NotasPrensaWebsocketService } from '@core/services/notas-prensa-websocket.service'
import { PaginasService } from '@core/services/paginas.service'
import { DestinoWordpress, EstadoConexionSocket, NotaPrensa, NotaWordpressEstadoCambio, Pagina } from '@/app/types'
import { Subscription } from 'rxjs'
import { bajadaPreview, construirCambiosNota, todosLosDestinosSonTerminales } from './nota-prensa-detalle-format'
import { MAX_IMAGENES, RechazoImagen, nombreDeArchivo, validarImagenes } from '../imagenes-nota'
import { abrirProgramarModal } from '@app/components/programar-modal/programar-modal'
import { CONFLICTO, esConflicto, mensajeErrorProgramacion } from '@/app/core/programacion/errores'
import { detalleProgramado } from '@/app/core/programacion/estado-programado'

// Si a los N ms de conectar el socket todavía no llegó a 'conectado',
// asumimos que no va a conectar y arrancamos el fallback de polling — mismo
// criterio que job-detail.ts.
const TIMEOUT_FALLBACK_MS = 4000
const POLLING_INTERVAL_MS = 3500

@Component({
  selector: 'app-nota-prensa-detalle',
  imports: [DatePipe, NgClass, FormsModule, Icon, PageBreadcrumb],
  templateUrl: './nota-prensa-detalle.html',
  styles: `
    .workspace {
      display: grid;
      grid-template-columns: 1fr 340px;
      gap: 1.25rem;
      align-items: start;
    }
    @media (max-width: 980px) {
      .workspace {
        grid-template-columns: 1fr;
      }
    }

    .preview-panel-sticky {
      position: sticky;
      top: 1.25rem;
    }

    .post-media {
      aspect-ratio: 16 / 10;
      background: var(--theme-tertiary-bg);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--theme-secondary-color);
      font-size: 0.75rem;
      border-radius: var(--theme-border-radius) var(--theme-border-radius) 0 0;
      overflow: hidden;
    }
    .post-media img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 700;
      flex-shrink: 0;
      white-space: nowrap;
    }
    .status-pill .dot { width: 6px; height: 6px; border-radius: 50%; }
    .status-pill--programado { background: var(--theme-info-bg-subtle); color: var(--theme-info-text-emphasis); }
    .status-pill--programado .dot { background: var(--theme-info); }
    .status-pill--pendiente { background: var(--theme-warning-bg-subtle); color: var(--theme-warning-text-emphasis); }
    .status-pill--pendiente .dot { background: var(--theme-warning); }
    .status-pill--publicando { background: var(--theme-primary-bg-subtle); color: var(--theme-primary); }
    .status-pill--publicando .dot { background: var(--theme-primary); animation: nota-detalle-pulse 1.4s infinite; }
    .status-pill--publicado { background: var(--theme-success-bg-subtle); color: var(--theme-success-text-emphasis); }
    .status-pill--publicado .dot { background: var(--theme-success); }
    .status-pill--error { background: var(--theme-danger-bg-subtle); color: var(--theme-danger-text-emphasis); }
    .status-pill--error .dot { background: var(--theme-danger); }
    .status-pill--despublicado { background: var(--theme-secondary-bg-subtle); color: var(--theme-secondary-color); }
    .status-pill--despublicado .dot { background: var(--theme-secondary-color); }
    @keyframes nota-detalle-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }

    .destino-row + .destino-row {
      border-top: 1px solid var(--theme-border-color);
    }
  `,
})
export class NotaPrensaDetalle implements OnInit, OnDestroy {
  readonly categorias = CATEGORIAS_WORDPRESS

  nota = signal<NotaPrensa | null>(null)
  destinos = signal<DestinoWordpress[]>([])
  loading = signal(true)
  error = signal('')

  paginasPorId = signal<Map<string, Pagina>>(new Map())

  estadoConexion: Signal<EstadoConexionSocket>
  poleando = signal(false)

  // Programación (brief §3.4/3.6): reloj para el "hace X" de la pill de
  // destinos programados — se actualiza cada 30s, no en cada change detection.
  ahora = signal(new Date())
  private reloj?: ReturnType<typeof setInterval>
  readonly detalleProgramado = detalleProgramado
  avisoProgramacion = signal('')

  hayProgramados = computed(() => this.destinos().some((d) => d.estado === 'programado'))

  // Campos editables — reflejan lo escrito por el usuario en vivo, no lo
  // último guardado (por eso el panel de vista previa los usa directo).
  tituloEdit = signal('')
  cuerpoEdit = signal('')
  extractoEdit = signal('')
  categoriaEdit = signal('')

  // Imágenes nuevas: si se manda aunque sea una, el backend REEMPLAZA el
  // pool entero y lo re-reparte entre las páginas (no se agregan a las que
  // ya había). Vacío = no se tocan las actuales.
  imagenesNuevas = signal<File[]>([])
  previewImagenUrls = signal<string[]>([])
  rechazosImagenes = signal<RechazoImagen[]>([])

  readonly maxImagenes = MAX_IMAGENES

  // Primera imagen nueva, para el panel de vista previa (que muestra una sola).
  previewImagenUrl = computed(() => this.previewImagenUrls()[0] ?? null)

  // Qué filas de destino tienen abierto el texto que publicó la IA.
  private versionesIaAbiertas = signal<Set<string>>(new Set())

  // Último snapshot guardado con éxito — se usa para diffear qué campos
  // mandar en el próximo PATCH (contrato 2.3: solo lo que cambió).
  private valoresGuardados = { titulo: '', cuerpo: '', categoriaSlug: '', extracto: '' }

  guardando = signal(false)
  guardarError = signal('')
  conflicto409 = signal(false)

  reintentandoIds = signal<Set<string>>(new Set())

  eliminando = signal(false)
  eliminarError = signal('')
  private modalRef: NgbModalRef | null = null

  hayCambios = computed(() => {
    const cambios = construirCambiosNota(
      { titulo: this.tituloEdit(), cuerpo: this.cuerpoEdit(), categoriaSlug: this.categoriaEdit(), extracto: this.extractoEdit() },
      this.valoresGuardados
    )
    return Object.keys(cambios).length > 0 || this.imagenesNuevas().length > 0
  })

  // Título tal como lo escribió el usuario (base de las versiones IA).
  tituloBase = computed(() => this.nota()?.titulo ?? '')

  // Cuántas imágenes tiene la nota hoy. Las notas viejas no traen
  // imagenes_paths — ahí hay exactamente una (imagen_path).
  cantidadImagenesActuales = computed(() => {
    const nota = this.nota()
    if (!nota) return 0
    return nota.imagenes_paths?.length || (nota.imagen_path ? 1 : 0)
  })

  // Un destino sin titulo_ia todavía puede recibirlo: la reescritura corre
  // al publicar. Si ya terminó (publicado/error) y no llegó, esa página
  // salió con el texto base y no hay nada que esperar.
  esperaVersionIa(destino: DestinoWordpress): boolean {
    return this.nota()?.reescribir_ia === true && (destino.estado === 'pendiente' || destino.estado === 'publicando')
  }

  versionIaAbierta(destinoId: string): boolean {
    return this.versionesIaAbiertas().has(destinoId)
  }

  alternarVersionIa(destinoId: string): void {
    this.versionesIaAbiertas.update((actuales) => {
      const siguiente = new Set(actuales)
      if (siguiente.has(destinoId)) {
        siguiente.delete(destinoId)
      } else {
        siguiente.add(destinoId)
      }
      return siguiente
    })
  }

  nombreImagen(path: string): string {
    return nombreDeArchivo(path)
  }

  private notaId = ''
  private paramSub?: Subscription
  private eventosSub?: Subscription
  private pollingIntervalId: ReturnType<typeof setInterval> | null = null
  private fallbackTimeoutId: ReturnType<typeof setTimeout> | null = null

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private notasPrensaService: NotasPrensaService,
    private paginasService: PaginasService,
    private websocketService: NotasPrensaWebsocketService,
    private modalService: NgbModal
  ) {
    this.estadoConexion = this.websocketService.estadoConexion()

    effect(() => {
      const estado = this.estadoConexion()
      if (estado === 'conectado') {
        this.detenerPolling()
      } else if (estado === 'rechazado') {
        this.iniciarPolling()
      }
    })
  }

  ngOnInit(): void {
    this.reloj = setInterval(() => this.ahora.set(new Date()), 30_000)

    this.paramSub = this.route.paramMap.subscribe((params) => {
      const id = params.get('id')
      if (!id) {
        this.error.set('Nota de prensa no encontrada.')
        this.loading.set(false)
        return
      }
      this.iniciarParaNota(id)
    })
  }

  ngOnDestroy(): void {
    this.paramSub?.unsubscribe()
    this.limpiarEstadoAnterior()
    if (this.reloj) clearInterval(this.reloj)
  }

  private iniciarParaNota(id: string): void {
    this.limpiarEstadoAnterior()

    this.notaId = id
    this.nota.set(null)
    this.loading.set(true)
    this.error.set('')
    this.guardarError.set('')
    this.conflicto409.set(false)
    this.eliminarError.set('')
    this.quitarTodasLasImagenes()
    this.versionesIaAbiertas.set(new Set())

    this.cargarPaginas()
    this.cargarNota(id, true)

    this.websocketService.conectar()
    this.eventosSub = this.websocketService.eventos().subscribe((evento) => this.onEventoWs(evento))

    this.fallbackTimeoutId = setTimeout(() => {
      if (this.estadoConexion() !== 'conectado') {
        this.iniciarPolling()
      }
    }, TIMEOUT_FALLBACK_MS)
  }

  private limpiarEstadoAnterior(): void {
    this.websocketService.desconectar()
    this.eventosSub?.unsubscribe()
    this.detenerPolling()

    if (this.fallbackTimeoutId !== null) {
      clearTimeout(this.fallbackTimeoutId)
      this.fallbackTimeoutId = null
    }

    for (const url of this.previewImagenUrls()) {
      URL.revokeObjectURL(url)
    }
  }

  private cargarPaginas(): void {
    this.paginasService.getPaginasModoWordpress().subscribe({
      next: (paginas) => {
        const mapa = new Map<string, Pagina>()
        for (const pagina of paginas) mapa.set(pagina._id, pagina)
        this.paginasPorId.set(mapa)
      },
      error: () => {
        // No bloqueamos la pantalla: sin esto, las filas de destino muestran
        // el _id de página crudo (ver nombrePagina()).
      },
    })
  }

  private cargarNota(id: string, esCargaInicial: boolean): void {
    this.notasPrensaService.obtener(id).subscribe({
      next: ({ nota, destinos }) => {
        this.nota.set(nota)
        this.destinos.set(destinos)

        if (esCargaInicial) {
          this.valoresGuardados = {
            titulo: nota.titulo,
            cuerpo: nota.cuerpo,
            categoriaSlug: nota.categoria_slug,
            extracto: nota.extracto ?? '',
          }
          this.tituloEdit.set(nota.titulo)
          this.cuerpoEdit.set(nota.cuerpo)
          this.extractoEdit.set(nota.extracto ?? '')
          this.categoriaEdit.set(nota.categoria_slug)
          this.loading.set(false)
        }

        if (todosLosDestinosSonTerminales(destinos) && nota.estado_general === 'completo') {
          this.detenerPolling()
        }
      },
      error: (err: HttpErrorResponse) => {
        if (esCargaInicial) {
          if (err.status === 403 || err.status === 404) {
            this.error.set('La nota de prensa no existe o no tienes acceso a ella.')
          } else {
            this.error.set('No se pudo cargar la nota de prensa. Vuelve a intentarlo más tarde.')
          }
          this.loading.set(false)
        } else {
          this.detenerPolling()
        }
      },
    })
  }

  private onEventoWs(evento: NotaWordpressEstadoCambio): void {
    if (evento.notaId !== this.notaId) return

    const existe = this.destinos().some((d) => d._id === evento.destinoId)
    if (!existe) {
      this.cargarNota(this.notaId, false)
      return
    }

    this.destinos.update((actual) =>
      actual.map((d) =>
        d._id === evento.destinoId
          ? {
              ...d,
              estado: evento.estado,
              wp_post_id: evento.wpPostId ?? d.wp_post_id,
              wp_post_url: evento.wpPostUrl ?? d.wp_post_url,
              error_message: evento.estado === 'error' ? evento.errorMessage ?? d.error_message : undefined,
              programado_para: evento.estado === 'programado' ? evento.programadoPara ?? d.programado_para : undefined,
            }
          : d
      )
    )

    const nota = this.nota()
    if (nota && todosLosDestinosSonTerminales(this.destinos())) {
      this.nota.set({ ...nota, estado_general: 'completo' })
      this.detenerPolling()
    }
  }

  private iniciarPolling(): void {
    if (this.pollingIntervalId !== null) return
    if (todosLosDestinosSonTerminales(this.destinos()) && this.nota()?.estado_general === 'completo') return

    this.poleando.set(true)
    // Fallback: mientras el socket esté conectado (o conectando), los
    // eventos ya llegan por ahí — repollear igual dispararía un GET cada
    // POLLING_INTERVAL_MS durante horas si la programación deja destinos
    // no terminales por mucho tiempo. Mismo patrón que columna-detalle.
    this.pollingIntervalId = setInterval(() => {
      const estado = this.estadoConexion()
      if (estado === 'conectado' || estado === 'conectando') return

      this.cargarNota(this.notaId, false)
    }, POLLING_INTERVAL_MS)
  }

  private detenerPolling(): void {
    if (this.pollingIntervalId !== null) {
      clearInterval(this.pollingIntervalId)
      this.pollingIntervalId = null
    }
    this.poleando.set(false)
  }

  nombrePagina(paginaId: string): string {
    return this.paginasPorId().get(paginaId)?.nombre ?? paginaId
  }

  urlPagina(paginaId: string): string | null {
    return this.paginasPorId().get(paginaId)?.wordpress_url ?? null
  }

  categoriaLabel(slug: string): string {
    return this.categorias.find((c) => c.slug === slug)?.label ?? slug
  }

  claseEstadoDestino(estado: DestinoWordpress['estado']): string {
    return `status-pill--${estado}`
  }

  etiquetaEstadoDestino(estado: DestinoWordpress['estado']): string {
    const etiquetas: Record<DestinoWordpress['estado'], string> = {
      programado: 'Programado',
      pendiente: 'Pendiente',
      publicando: 'Publicando',
      publicado: 'Publicado',
      error: 'Error',
      despublicado: 'No publicado',
    }
    return etiquetas[estado]
  }

  estaReintentando(destinoId: string): boolean {
    return this.reintentandoIds().has(destinoId)
  }

  reintentar(destinoId: string): void {
    if (this.estaReintentando(destinoId)) return
    this.reintentandoIds.update((actual) => new Set(actual).add(destinoId))

    this.notasPrensaService.reintentar(this.notaId, destinoId).subscribe({
      next: (actualizado) => {
        this.destinos.update((actual) => actual.map((d) => (d._id === destinoId ? actualizado : d)))
        this.quitarDeReintentando(destinoId)
        this.iniciarPolling()
      },
      error: () => this.quitarDeReintentando(destinoId),
    })
  }

  private quitarDeReintentando(destinoId: string): void {
    this.reintentandoIds.update((actual) => {
      const next = new Set(actual)
      next.delete(destinoId)
      return next
    })
  }

  // --- Programación --------------------------------------------------------
  //
  // Reprogramar toma la ventana de los destinos ya 'programado' (mín/máx de
  // sus programado_para) como valor inicial del modal — si difieren, la
  // ventana inicial cubre el rango completo. `programar()` reemplaza la
  // programación entera de la nota (no por destino individual).

  async reprogramar(): Promise<void> {
    this.avisoProgramacion.set('')
    const programados = this.destinos().filter((d) => d.estado === 'programado')
    const horas = programados
      .map((d) => d.programado_para)
      .filter((h): h is string => !!h)
      .sort()

    const r = await abrirProgramarModal(this.modalService, {
      titulo: 'Reprogramar',
      cantidad: programados.length,
      inicial: horas.length ? { inicio: horas[0], fin: horas[horas.length - 1] } : null,
      textoConfirmar: 'Reprogramar',
      accion: (v) => this.notasPrensaService.programar(this.notaId, v),
    })
    if (r === null) return
    if (esConflicto(r)) this.avisoProgramacion.set(CONFLICTO)
    this.cargarNota(this.notaId, false)
  }

  cancelarProgramacion(): void {
    if (
      !window.confirm(
        'Los medios programados quedan como "No publicado". Puedes volver a publicarlos con "Republicar".'
      )
    )
      return

    this.avisoProgramacion.set('')
    this.notasPrensaService.cancelarProgramacion(this.notaId).subscribe({
      next: () => this.cargarNota(this.notaId, false),
      error: (e: HttpErrorResponse) => this.errorProgramacion(e),
    })
  }

  publicarAhora(destinoId: string): void {
    this.avisoProgramacion.set('')
    this.notasPrensaService.publicarAhora(this.notaId, destinoId).subscribe({
      next: () => {
        this.cargarNota(this.notaId, false)
        this.iniciarPolling()
      },
      error: (e: HttpErrorResponse) => this.errorProgramacion(e),
    })
  }

  private errorProgramacion(e: HttpErrorResponse): void {
    this.avisoProgramacion.set(mensajeErrorProgramacion(e))
    if (e.status === 409) this.cargarNota(this.notaId, false)
  }

  // --- Despublicar una sola página ---------------------------------------

  despublicandoIds = signal<Set<string>>(new Set())
  despublicarError = signal('')

  estaDespublicando(destinoId: string): boolean {
    return this.despublicandoIds().has(destinoId)
  }

  despublicar(destinoId: string): void {
    if (this.estaDespublicando(destinoId)) return

    this.despublicarError.set('')
    this.despublicandoIds.update((actual) => new Set(actual).add(destinoId))

    this.notasPrensaService.despublicar(this.notaId, destinoId).subscribe({
      next: (actualizado) => {
        this.destinos.update((actual) => actual.map((d) => (d._id === destinoId ? actualizado : d)))
        this.quitarDeDespublicando(destinoId)
      },
      error: (err: HttpErrorResponse) => {
        this.quitarDeDespublicando(destinoId)
        this.despublicarError.set(this.mensajeErrorDespublicar(err.status))
      },
    })
  }

  // El 502 es el caso interesante: WordPress rechazó el borrado y el
  // destino quedó publicado — se puede reintentar sin efectos raros.
  private mensajeErrorDespublicar(status: number): string {
    if (status === 409) return 'Esa página se está publicando en este momento. Espera a que termine e intenta de nuevo.'
    if (status === 400) return 'Esa página no tiene un post publicado para retirar.'
    if (status === 502) return 'WordPress no pudo borrar el post. El post sigue publicado — puedes intentarlo otra vez.'
    return 'No se pudo despublicar. Vuelve a intentarlo.'
  }

  private quitarDeDespublicando(destinoId: string): void {
    this.despublicandoIds.update((actual) => {
      const next = new Set(actual)
      next.delete(destinoId)
      return next
    })
  }

  onImagenSeleccionada(event: Event): void {
    const input = event.target as HTMLInputElement
    this.agregarImagenes(Array.from(input.files ?? []))
    input.value = ''
  }

  private agregarImagenes(archivos: File[]): void {
    if (!archivos.length) return

    const { aceptadas, rechazos } = validarImagenes(archivos, this.imagenesNuevas())

    if (aceptadas.length) {
      this.imagenesNuevas.update((actuales) => [...actuales, ...aceptadas])
      this.previewImagenUrls.update((actuales) => [...actuales, ...aceptadas.map((a) => URL.createObjectURL(a))])
    }

    this.rechazosImagenes.set(rechazos)
  }

  quitarImagen(indice: number): void {
    const url = this.previewImagenUrls()[indice]
    if (url) URL.revokeObjectURL(url)

    this.imagenesNuevas.update((actuales) => actuales.filter((_, i) => i !== indice))
    this.previewImagenUrls.update((actuales) => actuales.filter((_, i) => i !== indice))
  }

  quitarTodasLasImagenes(): void {
    for (const url of this.previewImagenUrls()) URL.revokeObjectURL(url)
    this.imagenesNuevas.set([])
    this.previewImagenUrls.set([])
    this.rechazosImagenes.set([])
  }

  descartarRechazosImagenes(): void {
    this.rechazosImagenes.set([])
  }

  bajadaPreview(): string {
    return bajadaPreview(this.cuerpoEdit(), this.extractoEdit())
  }

  guardarCambios(): void {
    if (!this.hayCambios() || this.guardando()) return

    const cambios = construirCambiosNota(
      { titulo: this.tituloEdit(), cuerpo: this.cuerpoEdit(), categoriaSlug: this.categoriaEdit(), extracto: this.extractoEdit() },
      this.valoresGuardados
    )
    const imagenes = this.imagenesNuevas()

    this.guardando.set(true)
    this.guardarError.set('')
    this.conflicto409.set(false)

    this.notasPrensaService
      .actualizar(this.notaId, { ...cambios, ...(imagenes.length ? { imagenes } : {}) })
      .subscribe({
        next: (notaActualizada) => {
          this.guardando.set(false)
          this.nota.set(notaActualizada)
          this.valoresGuardados = {
            titulo: notaActualizada.titulo,
            cuerpo: notaActualizada.cuerpo,
            categoriaSlug: notaActualizada.categoria_slug,
            extracto: notaActualizada.extracto ?? '',
          }
          this.quitarTodasLasImagenes()
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false)
          if (err.status === 409) {
            this.conflicto409.set(true)
          } else {
            this.guardarError.set('No se pudieron guardar los cambios. Vuelve a intentarlo.')
          }
        },
      })
  }

  abrirConfirmEliminar(contenido: TemplateRef<unknown>): void {
    this.eliminarError.set('')
    this.modalRef = this.modalService.open(contenido, { centered: true })
  }

  cerrarConfirmEliminar(): void {
    this.modalRef?.dismiss()
    this.modalRef = null
  }

  confirmarEliminar(): void {
    if (this.eliminando()) return
    this.eliminando.set(true)
    this.eliminarError.set('')

    this.notasPrensaService.eliminar(this.notaId).subscribe({
      next: () => {
        this.modalRef?.close()
        this.modalRef = null
        this.router.navigate(['/notas-prensa'])
      },
      error: () => {
        this.eliminando.set(false)
        this.eliminarError.set('No se pudo eliminar la nota. Vuelve a intentarlo.')
      },
    })
  }
}
