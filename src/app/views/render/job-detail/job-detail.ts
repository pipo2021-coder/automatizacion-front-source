import { DatePipe, NgClass } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnDestroy, OnInit, Signal, WritableSignal, computed, effect, signal } from '@angular/core'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginaAvatar } from '@app/components/pagina-avatar/pagina-avatar'
import { PublishWidget } from './components/publish-widget/publish-widget'
import { agruparPorPagina } from './job-detail-format'
import { DestinosService } from '@core/services/destinos.service'
import { PaginasService } from '@core/services/paginas.service'
import { TrabajosService } from '@core/services/trabajos.service'
import { RenderWebsocketService } from '@core/services/websocket.service'
import { detalleProgramado } from '@/app/core/programacion/estado-programado'
import { Destino, EstadoConexionSocket, Pagina, PublicacionActualizadaEvent, RenderActualizadoEvent, RenderJob, TrabajoConRenders } from '@/app/types'
import { Subscription } from 'rxjs'

// Estados en los que ya no tiene sentido seguir escuchando actualizaciones
// (ni por WebSocket ni por polling): el render llegó a un punto terminal.
const ESTADOS_TERMINALES = new Set(['listo', 'error', 'aceptado', 'descartado', 'guardado'])

// Estados del evento de WS para los cuales el payload ({ trabajoId, renderId,
// estado }) no alcanza para actualizar la card (falta output_path/error_message)
// y hay que ir a buscar el trabajo completo de nuevo.
const ESTADOS_QUE_REQUIEREN_REFETCH = new Set(['listo', 'error'])

// Si a los N ms de llamar a conectar() el socket todavía no llegó a
// 'conectado', asumimos que no va a conectar (red lenta, backend caído, etc.)
// y arrancamos el fallback de polling.
const TIMEOUT_FALLBACK_MS = 4000

// Frecuencia del polling de fallback.
const POLLING_INTERVAL_MS = 3500

// Cuántos thumbnails se piden a la vez (ver cargarThumbnail). 4 llena la
// grilla rápido sin ahogar al backend ni al navegador cuando un trabajo
// tiene decenas de renders.
const MAX_THUMBNAILS_EN_PARALELO = 4

type Pestana = 'todos' | 'aceptados' | 'descartados' | 'borradores'

// Metadata del archivo original que create-render manda vía state del
// router al navegar acá recién creado un trabajo (ver comentario en
// JobDetail.archivoInfo).
type ArchivoInfo = { width?: number; height?: number; duracion?: number; size?: number }

// Mapea cada pestaña (salvo "todos") al estado de RenderJob que agrupa.
// "Borradores" == estado 'guardado': todavía no se decidió si se publica o
// se descarta, queda para revisar más tarde (otro módulo, a futuro).
const ESTADO_POR_PESTANA: Record<Exclude<Pestana, 'todos'>, RenderJob['estado']> = {
  aceptados: 'aceptado',
  descartados: 'descartado',
  borradores: 'guardado',
}

@Component({
  selector: 'app-job-detail',
  imports: [NgClass, DatePipe, RouterLink, Icon, PageBreadcrumb, PaginaAvatar, PublishWidget],
  templateUrl: './job-detail.html',
  styles: `
    /* Grid de 2 columnas ocupando el 100% del card-header: la 1fr se lleva
       todo el espacio sobrante y empuja al grupo de acciones (columna auto,
       a su ancho de contenido) contra el borde derecho — el equivalente
       moderno de un float:right, sin necesitar clearfix y sin que el ancho
       del grupo de acciones dependa de que el resto del toolbar no lo
       empuje (float SÍ tendría este problema si el toolbar creciera; grid
       no). Un float real no serviría acá de todos modos: la propiedad
       float no tiene efecto sobre los hijos de un contenedor grid/flex. */
    .renders-toolbar {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: 0.75rem;
      width: 100%;
    }

    /* Bajo ~576px el grupo de acciones (3 botones con texto) ya no entra
       como columna "auto" junto a las pestañas sin forzar scroll
       horizontal en todo el card — se apilan en su propia fila. */
    @media (max-width: 575.98px) {
      .renders-toolbar {
        grid-template-columns: 1fr;
      }
      .pestana-segmented {
        width: 100%;
        min-width: 0;
        overflow-x: auto;
      }
      .renders-toolbar .btn-group {
        width: 100%;
        flex-wrap: wrap;
      }
    }

    /* flex-wrap (no grid): a diferencia de un grid de columnas 1fr, acá cada
       card conserva el ancho que le da su propio aspect-ratio (ver
       .render-card { width: fit-content }) en vez de estirarse a ocupar
       toda su columna — así un thumbnail vertical no deja huecos vacíos a
       los costados. */
    .renders-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 1.125rem;
    }

    .metadata-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      align-items: center;
      gap: 0.75rem 1.5rem;
    }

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

    .pestana-segmented {
      display: inline-flex;
      /* Un grid item con width:auto se estira por defecto a llenar su
         columna (justify-self:stretch) — sin esto el fondo de la píldora
         se alargaría vacío después del último botón. */
      justify-self: start;
      background: var(--theme-tertiary-bg);
      border-radius: 999px;
      padding: 4px;
      gap: 2px;
    }

    .pestana-segmented button {
      border: none;
      background: transparent;
      border-radius: 999px;
      padding: 0.375rem 0.75rem;
      font-size: 0.8125rem;
      color: inherit;
      display: flex;
      align-items: center;
      gap: 0.375rem;
    }

    .pestana-segmented button .count {
      font-size: 0.7rem;
      opacity: 0.75;
    }

    .pestana-segmented button.active {
      background: var(--theme-body-bg);
      box-shadow: var(--theme-box-shadow-sm);
    }

    .render-card {
      border-width: 1.5px;
      transition: box-shadow 0.15s ease, transform 0.15s ease;
      /* Bootstrap le pone width:100% a .card por defecto — esto lo anula
         para que el ancho lo determine su contenido (la caja de preview
         con aspect-ratio real), no la celda del flex-wrap. */
      width: fit-content;
    }

    .render-card:hover {
      box-shadow: var(--theme-box-shadow-sm);
      transform: translateY(-2px);
    }

    /* Ancho derivado del aspect-ratio real (bindeado en el html vía
       aspectRatioDe()); el alto es fijo PERO distinto por familia de
       formato (ver categoriaFormato() + .render-preview-box--* abajo), no
       compartido — cada familia necesita su propio alto para dar la
       cantidad-por-fila pedida. Calculado sobre un viewport ancho de
       referencia (~1920px, sidenav 240px + paddings de container/card,
       ancho útil ~1624px, gap 1.125rem entre cards):
         horizontal (16:9) → 4 por fila → alto 221px
         cuadrado   (1:1)  → 5 por fila → alto 310px
         vertical   (9:16) → 6 por fila → alto 455px */
    .render-preview-box {
      background: var(--theme-tertiary-bg);
    }

    .render-preview-box--horizontal {
      height: 221px;
    }

    .render-preview-box--cuadrado {
      height: 310px;
    }

    .render-preview-box--vertical {
      height: 455px;
    }

    .pagina-chip {
      background: var(--theme-tertiary-bg);
      max-width: 100%;
    }

    .pagina-chip span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .render-card__badge {
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .render-card__footer > *:not(:last-child) {
      border-right: 1px solid var(--theme-border-color);
    }

    /* > * en vez de > button: el estado "publicado" reemplaza los 3
       botones de decisión por un <a> (Ver publicación) que ocupa el mismo
       carril — mismo look, distinto tag. */
    .render-card__footer > * {
      flex: 1;
      border: none;
      background: transparent;
      padding: 0.5rem 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.25rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-decoration: none;
      transition: background 0.15s ease;
    }

    .render-card__footer > *:not(:disabled):hover {
      background: var(--theme-tertiary-bg);
    }

    .render-card__footer > button:disabled {
      opacity: 0.5;
    }

    .render-card__footer {
      border-top: 1px solid var(--theme-border-color);
    }

    .render-card__redes {
      width: 22px;
      flex-shrink: 0;
      border-left: 1px solid var(--theme-border-color);
    }

    .render-card__red-btn {
      flex: 1;
      border: none;
      background: transparent;
      color: inherit;
      opacity: 0.5;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      padding: 0;
    }

    .render-card__red-btn--fb,
    .render-card__red-btn--ig {
      opacity: 1;
    }

    /* Colores de marca — misma excepción de color fijo ya aprobada para
       este componente (antes en .chip--fb/.chip--ig, ahora acá). */
    .render-card__red-btn--fb { background: rgba(24, 119, 242, 0.12); color: #1877f2; }
    .render-card__red-btn--ig { background: rgba(214, 36, 159, 0.12); color: #d6249f; }

    .render-card__red-error {
      position: absolute;
      top: 1px;
      right: 1px;
      font-size: 0.55rem;
      line-height: 1;
    }
  `,
})
export class JobDetail implements OnInit, OnDestroy {
  data = signal<TrabajoConRenders | null>(null)
  loading = signal(true)
  error = signal('')

  paginasPorId = signal<Map<string, Pagina>>(new Map())

  estadoConexion: Signal<EstadoConexionSocket>
  poleando = signal(false)

  decidiendoIds = signal<Set<string>>(new Set())
  decisionErrors = signal<Record<string, string>>({})

  pestanaActiva = signal<Pestana>('todos')

  // Progreso del renderizado en sí (no de la decisión) — cuenta cuántos
  // renders ya terminaron de procesarse (listo/error/aceptado/descartado/
  // guardado) sobre el total. "Completo" cuando no queda ninguno
  // pendiente/renderizando.
  renderProgress = computed(() => {
    const renders = this.data()?.renders ?? []
    const total = renders.length
    const completados = renders.filter((r) => !this.esProcesando(r.estado)).length
    return { completados, total, completo: total > 0 && completados === total }
  })

  rendersFiltrados = computed(() => {
    const renders = this.data()?.renders ?? []
    const pestana = this.pestanaActiva()
    if (pestana === 'todos') return renders
    return renders.filter((r) => r.estado === ESTADO_POR_PESTANA[pestana])
  })

  gruposPorPagina = computed(() => agruparPorPagina(this.rendersFiltrados()))

  conteoPorPestana = computed(() => {
    const renders = this.data()?.renders ?? []
    return {
      todos: renders.length,
      aceptados: renders.filter((r) => r.estado === 'aceptado').length,
      descartados: renders.filter((r) => r.estado === 'descartado').length,
      borradores: renders.filter((r) => r.estado === 'guardado').length,
    }
  })

  // Thumbnail liviano (1 frame de ffmpeg para video, la imagen tal cual
  // para imagen) — se pide para TODAS las cards en 'listo' en paralelo.
  // Nunca se baja el archivo completo desde esta pantalla.
  thumbnailUrls = signal<Map<string, string>>(new Map())
  thumbnailLoadingIds = signal<Set<string>>(new Set())
  thumbnailErrors = signal<Map<string, string>>(new Map())

  // Cola de thumbnails pendientes (ver cargarThumbnail más abajo).
  private colaThumbnails: string[] = []
  private thumbnailsEnVuelo = 0

  // Proporción real del thumbnail ya cargado (naturalWidth/naturalHeight del
  // propio <img>) — el thumbnail es 1 frame del output real (o la imagen
  // final tal cual), así que su relación de aspecto coincide con la del
  // render. Se usa para que la caja de preview no fuerce todo a cuadrado y
  // se vea el resultado completo (vertical/horizontal/cuadrado según
  // corresponda), en vez de recortarlo con object-fit: cover sobre un 1:1.
  dimensionesPorRender = signal<Map<string, { width: number; height: number }>>(new Map())

  // Metadata del ARCHIVO ORIGINAL subido (no de cada render, que es el
  // mismo archivo fuente aplicado a cada página) — no hay endpoint que
  // permita descargar/inspeccionar el input ya guardado en el backend, así
  // que solo la tenemos si venimos recién de crear el trabajo: create-render
  // la lee del propio File en el navegador (antes de subirlo) y la manda acá
  // vía state de router al navegar. Si se entra a esta pantalla por otro
  // lado (ej. "Mis Trabajos", o F5), esto queda null y solo mostramos lo que
  // sí es siempre reconstruible desde la respuesta del backend (el formato,
  // por la extensión de input_path).
  archivoInfo = signal<ArchivoInfo | null>(null)

  // Solo para saber si un render ya se publicó (congela sus botones de
  // decisión) — no se usa para editar nada acá, esa es tarea exclusiva de
  // /trabajos/:id/publicar. Se pide una vez con GET (sin preparar(), que
  // crearía destinos de más para renders que ni siquiera se decidieron
  // todavía) y puede llegar vacío si nunca se entró a esa pantalla.
  destinos = signal<Destino[]>([])

  // paginaId -> _id del render actualmente mostrado en esa card. Sin
  // entrada todavía = se muestra grupo.renders[0] (primera red por orden
  // de aparición).
  redActivaPorPagina = signal<Map<string, string>>(new Map())

  reintentandoIds = signal<Set<string>>(new Set())

  private trabajoId = ''
  private paramSub?: Subscription
  private eventosSub?: Subscription
  private eventosPublicacionSub?: Subscription
  private pollingIntervalId: ReturnType<typeof setInterval> | null = null
  private fallbackTimeoutId: ReturnType<typeof setTimeout> | null = null

  constructor(
    private route: ActivatedRoute,
    private trabajosService: TrabajosService,
    private paginasService: PaginasService,
    private destinosService: DestinosService,
    private websocketService: RenderWebsocketService
  ) {
    this.estadoConexion = this.websocketService.estadoConexion()

    // El estado de conexión es un signal mutado async (eventos de socket) —
    // reaccionamos acá para decidir cuándo prender/apagar el fallback de
    // polling, en vez de leerlo "a mano" en un setTimeout aislado.
    effect(() => {
      const estado = this.estadoConexion()

      // Mientras se generan los textos con IA no existe ningún render
      // todavía — ningún evento 'renderActualizado' puede avisarnos de la
      // transición a 'procesando' (recién ahí se crean los renders) ni a
      // 'error_generando_textos' (nunca se crea ninguno). Sondeamos igual
      // aunque el socket ya esté conectado, porque "conectado" solo
      // garantiza que vamos a enterarnos de eventos de renders que ya
      // existen.
      const estadoGeneral = this.data()?.trabajo.estado_general
      if (estadoGeneral === 'generando_textos' || estadoGeneral === 'descargando') {
        // Igual que 'generando_textos': durante 'descargando' no existe
        // ningún render todavía, así que ningún evento 'renderActualizado'
        // avisa de la transición a 'procesando'/'error_descarga' — sondeamos.
        this.iniciarPolling()
      } else if (estado === 'conectado') {
        this.detenerPolling()
      } else if (estado === 'rechazado') {
        this.iniciarPolling()
      }
    })

    // Apenas un render llega a 'listo' (o ya lo estaba en la carga inicial),
    // pedimos su thumbnail (liviano). Blob vía HttpClient porque un
    // <video>/<img> nativo no puede mandar el header Authorization que
    // exige el endpoint. esDecidible() (no solo 'listo'): un render ya
    // aceptado/descartado/guardado tiene output_path igual que uno recién
    // listo, y las pestañas necesitan poder mostrar su preview también.
    effect(() => {
      const trabajoData = this.data()
      if (!trabajoData) return

      for (const render of trabajoData.renders) {
        if (!this.esDecidible(render.estado)) continue
        if (this.thumbnailUrls().has(render._id)) continue
        if (this.thumbnailLoadingIds().has(render._id)) continue
        if (this.thumbnailErrors().has(render._id)) continue
        this.cargarThumbnail(render._id)
      }
    })
  }

  ngOnInit(): void {
    // paramMap como Observable, no snapshot: si Angular reutiliza esta
    // misma instancia de componente al navegar de /trabajos/A a
    // /trabajos/B (pasa por defecto cuando es la misma ruta con distinto
    // parámetro), ngOnInit no se vuelve a ejecutar — sin esto, la pantalla
    // se quedaba mostrando el trabajo/renders/thumbnails del anterior.
    this.paramSub = this.route.paramMap.subscribe((params) => {
      const id = params.get('id')
      if (!id) {
        this.error.set('Trabajo no encontrado.')
        this.loading.set(false)
        return
      }
      this.iniciarParaTrabajo(id)
    })
  }

  ngOnDestroy(): void {
    this.paramSub?.unsubscribe()
    this.limpiarEstadoDeTrabajoAnterior()
  }

  private iniciarParaTrabajo(id: string): void {
    // Si veníamos de otro trabajo (misma instancia de componente
    // reutilizada), cortamos todo lo del anterior antes de arrancar.
    this.limpiarEstadoDeTrabajoAnterior()

    this.trabajoId = id
    this.data.set(null)
    this.loading.set(true)
    this.error.set('')
    this.thumbnailUrls.set(new Map())
    this.thumbnailLoadingIds.set(new Set())
    this.thumbnailErrors.set(new Map())
    this.dimensionesPorRender.set(new Map())
    this.decidiendoIds.set(new Set())
    this.decisionErrors.set({})
    this.pestanaActiva.set('todos')
    this.archivoInfo.set((history.state?.archivoInfo as ArchivoInfo | undefined) ?? null)
    this.destinos.set([])
    this.redActivaPorPagina.set(new Map())

    this.cargarPaginas()
    this.cargarTrabajo(id, true)
    this.cargarDestinos(id)

    this.websocketService.conectar(id)
    this.eventosSub = this.websocketService.eventos().subscribe((evento) => this.onEventoWs(evento))
    this.eventosPublicacionSub = this.websocketService.eventosPublicacion().subscribe((evento) => this.onEventoWsPublicacion(evento))

    this.fallbackTimeoutId = setTimeout(() => {
      if (this.estadoConexion() !== 'conectado') {
        this.iniciarPolling()
      }
    }, TIMEOUT_FALLBACK_MS)
  }

  private limpiarEstadoDeTrabajoAnterior(): void {
    this.websocketService.desconectar()
    this.eventosSub?.unsubscribe()
    this.eventosPublicacionSub?.unsubscribe()
    this.detenerPolling()

    if (this.fallbackTimeoutId !== null) {
      clearTimeout(this.fallbackTimeoutId)
      this.fallbackTimeoutId = null
    }

    for (const url of this.thumbnailUrls().values()) {
      URL.revokeObjectURL(url)
    }

    // Los thumbnails encolados del trabajo anterior no sirven para el
    // nuevo — se descartan (los ya en vuelo terminan solos y liberan su
    // cupo al volver).
    this.colaThumbnails = []
  }

  private cargarPaginas(): void {
    this.paginasService.getPaginas().subscribe({
      next: (paginas) => {
        const mapa = new Map<string, Pagina>()
        for (const pagina of paginas) {
          mapa.set(pagina._id, pagina)
        }
        this.paginasPorId.set(mapa)
      },
      error: () => {
        // No bloqueamos la pantalla por esto: si falla, mostramos el _id
        // crudo de la página en la card (ver nombrePagina()).
      },
    })
  }

  private cargarDestinos(id: string): void {
    this.destinosService.listar(id).subscribe({
      next: (destinos) => this.destinos.set(destinos),
      // 404/lo-que-sea si el trabajo nunca pasó por preparar(): no hay nada
      // publicado todavía, se comporta igual que un array vacío.
      error: () => this.destinos.set([]),
    })
  }

  private cargarTrabajo(id: string, esCargaInicial: boolean): void {
    this.trabajosService.obtenerTrabajo(id).subscribe({
      next: (data) => {
        this.data.set(data)
        if (esCargaInicial) {
          this.loading.set(false)
        }
        if (this.todosLosRendersSonTerminales(data.renders)) {
          this.detenerPolling()
        }
      },
      error: (err: HttpErrorResponse) => {
        if (esCargaInicial) {
          if (err.status === 403) {
            this.error.set('No tienes acceso a este trabajo.')
          } else if (err.status === 404) {
            this.error.set('El trabajo no existe.')
          } else {
            this.error.set('No se pudo cargar el trabajo. Vuelve a intentarlo más tarde.')
          }
          this.loading.set(false)
        } else {
          // Un poll fallando no debería tirar abajo toda la pantalla (ya
          // hay datos cargados) — dejamos de sondear para no insistir contra
          // un backend que está devolviendo error.
          this.detenerPolling()
        }
      },
    })
  }

  private onEventoWs(evento: RenderActualizadoEvent): void {
    if (evento.trabajoId !== this.trabajoId) {
      return
    }

    const actual = this.data()
    if (!actual) {
      return
    }

    const existe = actual.renders.some((r) => r._id === evento.renderId)

    // Un render que no conocíamos todavía (recién creado por el backend —
    // ej. al salir de 'generando_textos', donde arrancamos con renders: [])
    // no se puede "parchear" en el array local: no tenemos ni su
    // pagina_id ni su plataforma. Mismo criterio que
    // ESTADOS_QUE_REQUIEREN_REFETCH para los que sí conocíamos — pedimos
    // el trabajo completo.
    if (!existe || ESTADOS_QUE_REQUIEREN_REFETCH.has(evento.estado)) {
      // El evento no trae output_path/error_message/pagina_id/plataforma —
      // vamos a buscar el trabajo completo para tener esos campos.
      this.cargarTrabajo(this.trabajoId, false)
      return
    }

    const nuevosRenders = actual.renders.map((r) => (r._id === evento.renderId ? { ...r, estado: evento.estado as RenderJob['estado'] } : r))
    this.data.set({ ...actual, renders: nuevosRenders })

    if (this.todosLosRendersSonTerminales(nuevosRenders)) {
      this.detenerPolling()
    }
  }

  private todosLosRendersSonTerminales(renders: RenderJob[]): boolean {
    return renders.length > 0 && renders.every((r) => ESTADOS_TERMINALES.has(r.estado))
  }

  private iniciarPolling(): void {
    if (this.pollingIntervalId !== null) {
      return
    }

    const renders = this.data()?.renders
    if (renders && this.todosLosRendersSonTerminales(renders)) {
      return
    }

    this.poleando.set(true)
    this.pollingIntervalId = setInterval(() => {
      this.cargarTrabajo(this.trabajoId, false)
    }, POLLING_INTERVAL_MS)
  }

  private detenerPolling(): void {
    if (this.pollingIntervalId !== null) {
      clearInterval(this.pollingIntervalId)
      this.pollingIntervalId = null
    }
    this.poleando.set(false)
  }

  idCorto(id: string): string {
    return id.slice(-6)
  }

  // Formato real de un archivo (mp4/png/jpg/webp) leído de la extensión de
  // su path — sirve tanto para el input del trabajo como para el output de
  // un render, ambos son solo un path de string.
  formatoDe(path: string | undefined): string | null {
    if (!path) return null
    const ext = path.split('.').pop()
    return ext ? ext.toUpperCase() : null
  }

  resolucionInput(): string | null {
    const info = this.archivoInfo()
    if (!info?.width || !info?.height) return null
    return `${info.width}×${info.height}`
  }

  duracionInput(): string | null {
    const segundos = this.archivoInfo()?.duracion
    if (!segundos || !Number.isFinite(segundos)) return null
    const minutos = Math.floor(segundos / 60)
    const resto = Math.round(segundos % 60)
    return minutos > 0 ? `${minutos}m ${resto}s` : `${resto}s`
  }

  tamanoInput(): string | null {
    const bytes = this.archivoInfo()?.size
    if (!bytes) return null
    const kb = bytes / 1024
    const mb = kb / 1024
    if (mb >= 1) return `${mb.toFixed(2)} MB`
    return `${kb.toFixed(2)} KB`
  }

  nombrePagina(paginaId: string): string {
    return this.paginasPorId().get(paginaId)?.nombre ?? paginaId
  }

  fbPageIdDe(paginaId: string): string {
    return this.paginasPorId().get(paginaId)?.fb_page_id ?? ''
  }

  esProcesando(estado: string): boolean {
    return estado === 'pendiente' || estado === 'renderizando'
  }

  thumbnailUrl(renderId: string): string | null {
    return this.thumbnailUrls().get(renderId) ?? null
  }

  cargandoThumbnail(renderId: string): boolean {
    return this.thumbnailLoadingIds().has(renderId)
  }

  errorThumbnail(renderId: string): string | null {
    return this.thumbnailErrors().get(renderId) ?? null
  }

  onThumbnailLoad(renderId: string, event: Event): void {
    const img = event.target as HTMLImageElement
    if (!img.naturalWidth || !img.naturalHeight) return
    this.dimensionesPorRender.update((m) => new Map(m).set(renderId, { width: img.naturalWidth, height: img.naturalHeight }))
  }

  // CSS aspect-ratio de la caja de preview: la real del thumbnail una vez
  // cargado, o un 1:1 neutro como placeholder mientras se lo espera (spinner,
  // error, o todavía procesando) — así la grilla no "salta" de tamaño.
  aspectRatioDe(renderId: string): string {
    const dim = this.dimensionesPorRender().get(renderId)
    return dim ? `${dim.width} / ${dim.height}` : '1 / 1'
  }

  // Determina a qué familia de formato pertenece un render para elegir el
  // alto de su caja de preview (ver .render-preview-box--* en los styles) —
  // cada familia tiene su propio alto calculado para que entre una cantidad
  // fija por fila (horizontal 4, cuadrado 5, vertical 6). Los umbrales
  // (1.3 y 0.75) están cómodos lejos de los 3 aspect-ratio reales que usa
  // el backend (16:9≈1.78, 1:1=1, 9:16≈0.56), así que un redondeo de
  // encoding no cambia la clasificación. 'cuadrado' es también el neutro
  // mientras no se conocen las dimensiones reales (mismo default que
  // aspectRatioDe): evita que la grilla "salte" de alto al cargar.
  categoriaFormato(renderId: string): 'horizontal' | 'cuadrado' | 'vertical' {
    const dim = this.dimensionesPorRender().get(renderId)
    if (!dim) return 'cuadrado'
    const ratio = dim.width / dim.height
    if (ratio > 1.3) return 'horizontal'
    if (ratio < 0.75) return 'vertical'
    return 'cuadrado'
  }

  // Ancho explícito de la card (px) derivado del alto fijo de su categoría
  // de formato + el aspect-ratio real (mismo criterio que aspectRatioDe/
  // categoriaFormato) — sin esto, el título/bajada generados por IA (sin
  // límite de ancho) hacen que .render-card (width: fit-content) se estire
  // para mostrar el texto en una sola línea, ignorando el ancho real de la
  // preview. Solo se usa en la card de modo linea_grafica (la de directo no
  // tiene título/bajada, así que nunca tuvo este problema).
  anchoTarjeta(renderId: string, tieneFranja: boolean): number {
    const alturas: Record<'horizontal' | 'cuadrado' | 'vertical', number> = { horizontal: 221, cuadrado: 310, vertical: 455 }
    const dim = this.dimensionesPorRender().get(renderId)
    const ratio = dim ? dim.width / dim.height : 1
    const anchoPreview = Math.round(alturas[this.categoriaFormato(renderId)] * ratio)
    return tieneFranja ? anchoPreview + 22 : anchoPreview
  }

  reintentarThumbnail(renderId: string): void {
    this.thumbnailErrors.update((m) => {
      const next = new Map(m)
      next.delete(renderId)
      return next
    })
    this.cargarThumbnail(renderId)
  }

  // Los thumbnails se piden de a MAX_THUMBNAILS_EN_PARALELO, no todos
  // juntos: un trabajo con decenas de páginas disparaba un request por
  // render al mismo tiempo, y cada uno hace que el backend lea/genere el
  // preview. La ráfaga saturaba tanto al orchestrator como al límite de
  // conexiones por host del navegador, y la pantalla tardaba en mostrar
  // cualquier cosa. Encolados, los primeros aparecen enseguida.
  private cargarThumbnail(renderId: string): void {
    this.thumbnailLoadingIds.update((s) => new Set(s).add(renderId))
    this.colaThumbnails.push(renderId)
    this.bombearColaThumbnails()
  }

  private bombearColaThumbnails(): void {
    while (this.thumbnailsEnVuelo < MAX_THUMBNAILS_EN_PARALELO && this.colaThumbnails.length) {
      const renderId = this.colaThumbnails.shift()!
      this.thumbnailsEnVuelo++

      this.trabajosService.obtenerPreview(renderId).subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob)
          this.thumbnailUrls.update((m) => new Map(m).set(renderId, url))
          this.terminarThumbnail(renderId)
        },
        error: () => {
          this.thumbnailErrors.update((m) => new Map(m).set(renderId, 'No se pudo cargar el preview.'))
          this.terminarThumbnail(renderId)
        },
      })
    }
  }

  private terminarThumbnail(renderId: string): void {
    this.thumbnailsEnVuelo = Math.max(0, this.thumbnailsEnVuelo - 1)
    this.quitarLoading(this.thumbnailLoadingIds, renderId)
    this.bombearColaThumbnails()
  }

  private quitarLoading(idsSignal: WritableSignal<Set<string>>, renderId: string): void {
    idsSignal.update((s) => {
      const next = new Set(s)
      next.delete(renderId)
      return next
    })
  }

  esDecidible(estado: string): boolean {
    return estado === 'listo' || estado === 'aceptado' || estado === 'descartado' || estado === 'guardado'
  }

  // Un render con al menos un Destino en 'publicado' ya salió a Facebook/
  // Instagram — a partir de ahí la decisión (aceptar/descartar/guardar) ya
  // no tiene sentido cambiarla, solo queda descargarlo o ir a ver el
  // estado real de la publicación en /trabajos/:id/publicar.
  estaPublicado(renderId: string): boolean {
    return this.destinos().some((d) => d.render_id === renderId && d.estado === 'publicado')
  }

  // Un render con al menos un Destino en 'programado' todavía va a salir a
  // Facebook/Instagram más tarde — descartarlo ahora no cancela esa
  // publicación futura. La decisión se congela igual que con 'publicado';
  // para reabrirla hay que cancelar la programación desde /publicar.
  tieneDestinoProgramado(renderId: string): boolean {
    return this.destinos().some((d) => d.render_id === renderId && d.estado === 'programado')
  }

  redActivaDe(grupo: { paginaId: string; renders: RenderJob[] }): RenderJob {
    const activaId = this.redActivaPorPagina().get(grupo.paginaId)
    return grupo.renders.find((r) => r._id === activaId) ?? grupo.renders[0]
  }

  seleccionarRed(paginaId: string, renderId: string): void {
    this.redActivaPorPagina.update((actual) => new Map(actual).set(paginaId, renderId))
  }

  grupoTieneError(render: RenderJob): boolean {
    return render.estado === 'error'
  }

  grupoListoParaDecidir(renders: RenderJob[]): boolean {
    return renders.every((r) => !this.esProcesando(r.estado))
  }

  grupoTienePublicables(renders: RenderJob[]): boolean {
    return renders.some((r) => this.esDecidible(r.estado))
  }

  grupoTotalmentePublicado(renders: RenderJob[]): boolean {
    const publicables = renders.filter((r) => this.esDecidible(r.estado))
    return publicables.length > 0 && publicables.every((r) => this.estaPublicado(r._id))
  }

  // Congela la decisión igual que grupoTotalmentePublicado, pero por
  // programación en vez de publicación ya hecha: alcanza con que algún
  // render decidible del grupo tenga un Destino 'programado' (no hace
  // falta que todos lo tengan — uno solo ya haría que "Descartar" mienta).
  grupoTieneProgramados(renders: RenderJob[]): boolean {
    return renders.some((r) => this.esDecidible(r.estado) && this.tieneDestinoProgramado(r._id))
  }

  grupoEstaDecidiendo(renders: RenderJob[]): boolean {
    return renders.some((r) => this.estaDecidiendo(r._id))
  }

  grupoErrorDecision(renders: RenderJob[]): string | null {
    for (const render of renders) {
      const error = this.errorDecision(render._id)
      if (error) return error
    }
    return null
  }

  decidirGrupo(renders: RenderJob[], estado: 'aceptado' | 'descartado' | 'guardado'): void {
    for (const render of renders) {
      if (this.esDecidible(render.estado) && !this.estaPublicado(render._id) && !this.tieneDestinoProgramado(render._id)) {
        this.decidir(render._id, estado)
      }
    }
  }

  descargarGrupo(renders: RenderJob[]): void {
    for (const render of renders) {
      if (render.output_path) {
        this.descargarRender(render._id, render.output_path)
      }
    }
  }

  destinosDeRender(renderId: string): Destino[] {
    return this.destinos().filter((d) => d.render_id === renderId)
  }

  destinoBadgeClass(estado: Destino['estado']): string {
    switch (estado) {
      case 'publicado':
        return 'bg-success-subtle text-success'
      case 'error':
        return 'bg-danger-subtle text-danger'
      case 'publicando':
        return 'bg-primary-subtle text-primary'
      case 'pendiente':
        return 'bg-warning-subtle text-warning'
      case 'programado':
        return 'bg-info-subtle text-info'
      default:
        return 'bg-secondary-subtle text-secondary'
    }
  }

  readonly detalleProgramado = detalleProgramado

  // A diferencia de publicar-trabajo.ts (que refetchea en 'publicado'/'error'
  // para traer post_url/error_message), acá solo se muestra un badge
  // compacto de plataforma+estado — el patch en memoria alcanza, sin
  // necesidad de un GET extra por evento.
  private onEventoWsPublicacion(evento: PublicacionActualizadaEvent): void {
    if (evento.trabajoId !== this.trabajoId) return
    this.destinos.update((actual) =>
      actual.map((d) =>
        d._id === evento.destinoId
          ? {
              ...d,
              estado: evento.estado,
              programado_para: evento.estado === 'programado' ? evento.programadoPara ?? d.programado_para : undefined,
            }
          : d
      )
    )
  }

  estaReintentando(destinoId: string): boolean {
    return this.reintentandoIds().has(destinoId)
  }

  reintentarDestino(destinoId: string): void {
    if (this.estaReintentando(destinoId)) return
    this.reintentandoIds.update((actual) => new Set(actual).add(destinoId))

    this.destinosService.reintentar(this.trabajoId, destinoId).subscribe({
      next: (actualizado) => {
        this.destinos.update((actual) => actual.map((d) => (d._id === destinoId ? actualizado : d)))
        this.quitarDeReintentando(destinoId)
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

  estaDecidiendo(renderId: string): boolean {
    return this.decidiendoIds().has(renderId)
  }

  errorDecision(renderId: string): string | null {
    return this.decisionErrors()[renderId] ?? null
  }

  decidir(renderId: string, estado: 'aceptado' | 'descartado' | 'guardado'): void {
    if (this.estaDecidiendo(renderId)) {
      return
    }

    this.marcarDecidiendo(renderId, true)
    this.limpiarErrorDecision(renderId)

    this.trabajosService.decidirRender(renderId, estado).subscribe({
      next: (renderActualizado) => {
        this.marcarDecidiendo(renderId, false)

        const actual = this.data()
        if (!actual) {
          return
        }

        const nuevosRenders = actual.renders.map((r) => (r._id === renderId ? renderActualizado : r))
        this.data.set({ ...actual, renders: nuevosRenders })
      },
      error: (err: HttpErrorResponse) => {
        this.marcarDecidiendo(renderId, false)

        if (err.status === 403) {
          this.setErrorDecision(renderId, 'No tienes permiso para decidir sobre este render.')
        } else if (err.status === 404) {
          this.setErrorDecision(renderId, 'Este render ya no existe.')
        } else {
          this.setErrorDecision(renderId, 'No se pudo guardar la decisión. Vuelve a intentarlo.')
        }
      },
    })
  }

  aceptarTodos(): void {
    this.decidirTodosLosDecidibles('aceptado')
  }

  guardarTodos(): void {
    this.decidirTodosLosDecidibles('guardado')
  }

  // Descarga el archivo completo (no el thumbnail liviano de la card) de
  // cada render decidible — mismo criterio de "aplica a" que el resto de
  // las acciones masivas. Un fallo puntual no bloquea el resto (igual que
  // decidirTodosLosDecidibles).
  // Un solo request: el backend arma el .zip con todos los renders
  // disponibles del trabajo (ya no se pide render por render).
  descargarTodos(): void {
    this.trabajosService.descargarTodos(this.trabajoId).subscribe({
      next: (blob) => this.dispararDescarga(blob, `trabajo-${this.idCorto(this.trabajoId)}.zip`),
      error: () => {},
    })
  }

  // Pública también: la usa el botón individual de cada card.
  descargarRender(renderId: string, outputPath: string | undefined): void {
    this.trabajosService.descargarRender(renderId).subscribe({
      next: (blob) => {
        const extension = this.formatoDe(outputPath)?.toLowerCase() ?? 'bin'
        this.dispararDescarga(blob, `render-${renderId}.${extension}`)
      },
      error: () => {},
    })
  }

  private dispararDescarga(blob: Blob, nombreArchivo: string): void {
    const url = URL.createObjectURL(blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = nombreArchivo
    enlace.click()
    URL.revokeObjectURL(url)
  }

  // Se aplica a cada render individualmente por su propio _id (mismo
  // decidir() de siempre) — cada render en la colección de la base tiene
  // su estado propio, independiente del resto de páginas del trabajo, así
  // que re-decidir uno no toca a los demás y un fallo puntual no bloquea
  // al resto (el error queda en la card de ESE render). Actúa sobre
  // cualquier render "decidible" (listo/aceptado/descartado/guardado) sin
  // importar en qué estado esté ahora — por eso el botón queda siempre
  // disponible, no solo para los recién renderizados.
  private decidirTodosLosDecidibles(estado: 'aceptado' | 'descartado' | 'guardado'): void {
    const renders = this.data()?.renders ?? []
    for (const render of renders) {
      if (this.esDecidible(render.estado)) {
        this.decidir(render._id, estado)
      }
    }
  }

  private marcarDecidiendo(renderId: string, activo: boolean): void {
    const next = new Set(this.decidiendoIds())
    if (activo) {
      next.add(renderId)
    } else {
      next.delete(renderId)
    }
    this.decidiendoIds.set(next)
  }

  private setErrorDecision(renderId: string, mensaje: string): void {
    this.decisionErrors.set({ ...this.decisionErrors(), [renderId]: mensaje })
  }

  private limpiarErrorDecision(renderId: string): void {
    if (!(renderId in this.decisionErrors())) {
      return
    }
    const next = { ...this.decisionErrors() }
    delete next[renderId]
    this.decisionErrors.set(next)
  }

  estadoBadgeClass(estado: string): string {
    switch (estado) {
      case 'listo':
      case 'aceptado':
        return 'bg-success-subtle text-success'
      case 'error':
        return 'bg-danger-subtle text-danger'
      case 'descartado':
        return 'bg-secondary-subtle text-secondary'
      case 'guardado':
        return 'bg-info-subtle text-info'
      default:
        return 'bg-warning-subtle text-warning'
    }
  }
}
