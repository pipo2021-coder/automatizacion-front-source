import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnDestroy, OnInit, computed, effect, inject, signal, untracked } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { NgbModal } from '@ng-bootstrap/ng-bootstrap'
import { Subject, Subscription, debounceTime, finalize } from 'rxjs'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { Icon } from '@app/components/icon/icon'
import { OpcionesProgramar, abrirProgramarModal } from '@app/components/programar-modal/programar-modal'
import { DestinosService } from '@core/services/destinos.service'
import { TrabajosService } from '@core/services/trabajos.service'
import { PaginasService } from '@core/services/paginas.service'
import { RenderWebsocketService } from '@core/services/websocket.service'
import { Destino, Pagina, PublicacionActualizadaEvent, RenderJob, Trabajo } from '@/app/types'
import { CONFLICTO, esConflicto, mensajeErrorProgramacion } from '@/app/core/programacion/errores'
import { Ventana } from '@/app/core/programacion/ventana'
import { TopBarPublicacion } from './components/top-bar-publicacion/top-bar-publicacion'
import { RenderCard } from './components/render-card/render-card'
import { PreviewPanel } from './components/preview-panel/preview-panel'
import { agregarHashtagPagina, esEditable, esProgramable, esPublicable, esPublicableEnRender, hashtagPagina, hashtagRegion } from './publicar-trabajo-format'

// Estados de Destino para los cuales el payload del evento de WS
// ({ trabajoId, destinoId, estado }) no alcanza para actualizar la fila
// (falta external_post_id/error_message) — hay que ir a buscar la lista
// completa de destinos de nuevo. Mismo criterio que ESTADOS_QUE_REQUIEREN_REFETCH
// en job-detail.ts, aplicado a Destino en vez de RenderJob.
const ESTADOS_DESTINO_QUE_REQUIEREN_REFETCH = new Set<Destino['estado']>(['publicado', 'error'])

@Component({
  selector: 'app-publicar-trabajo',
  imports: [PageBreadcrumb, Icon, TopBarPublicacion, RenderCard, PreviewPanel],
  templateUrl: './publicar-trabajo.html',
  styles: `
    .workspace {
      display: grid;
      grid-template-columns: 1fr 360px;
      gap: 1.25rem;
      align-items: start;
    }
    @media (max-width: 980px) {
      .workspace {
        grid-template-columns: 1fr;
      }
    }
    .render-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .preview-panel-sticky {
      position: sticky;
      top: 1.25rem;
    }
  `,
})
export class PublicarTrabajo implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute)
  private router = inject(Router)
  private destinosService = inject(DestinosService)
  private trabajosService = inject(TrabajosService)
  private paginasService = inject(PaginasService)
  private websocketService = inject(RenderWebsocketService)

  private modal = inject(NgbModal)

  private trabajoId = ''
  private paramSub?: Subscription
  private eventosSub?: Subscription
  private cambioCompartidoSub?: Subscription
  private reloj?: ReturnType<typeof setInterval>
  // Un solo Subject para debouncear la persistencia del caption compartido
  // — el reflejo optimista en pantalla (onCambioCompartido) no espera este
  // debounce, solo el PATCH real al backend.
  private cambioCompartidoSubject = new Subject<{ caption: string; hashtags: string[] }>()

  loading = signal(true)
  error = signal('')
  accionError = signal<string | null>(null)
  trabajo = signal<Trabajo | null>(null)
  renders = signal<RenderJob[]>([])
  paginasPorId = signal<Map<string, Pagina>>(new Map())
  destinos = signal<Destino[]>([])

  expandidos = signal<Set<string>>(new Set())
  seleccionado = signal<string | null>(null)
  procesandoIds = signal<Set<string>>(new Set())
  publicandoTodo = signal(false)
  generandoCaptions = signal(false)
  // Guarda contra doble click en "Cancelar programación": el DELETE cancela
  // TODOS los destinos programados del trabajo de una sola vez, así que un
  // segundo click mientras el primero está en vuelo no debería mandar un
  // segundo DELETE (no hay nada nuevo que cancelar, y duplicar el request
  // no aporta nada salvo una carrera con la respuesta del primero).
  cancelandoProgramacionTrabajo = signal(false)
  previewUrl = signal<string | null>(null)

  // Tic para las cuentas regresivas de los programados ("en 2 h 15 min").
  ahora = signal(new Date())

  // render_id de los renders cuyo caption/hashtags el usuario ya editó a
  // mano — dejan de heredar el caption compartido (spec: "Hereda el
  // compartido — editar lo desvincula"). No hay forma de re-vincular.
  desvinculados = signal<Set<string>>(new Set())

  // _id de los destinos para los que ya se disparó el PATCH de siembra de
  // hashtag de página, marcado ANTES del PATCH (no al confirmar éxito).
  // Sin esto, un fallo sostenido del backend genera un loop infinito: el
  // resync post-error trae de vuelta el destino con hashtags: [], el
  // effect de siembra lo vuelve a ver como "pendiente" y reintenta para
  // siempre. Con este Set, cada destino se siembra como máximo una vez por
  // sesión — si el PATCH falla, se resigna a no reintentar (igual criterio
  // que el resto de los manejadores de error de este archivo, que tampoco
  // reintentan solos).
  private sembrados = new Set<string>()

  renderesAceptados = computed(() => this.renders().filter((r) => r.estado === 'aceptado'))

  destinosPorRender = computed(() => {
    const mapa = new Map<string, Destino[]>()
    for (const destino of this.destinos()) {
      const lista = mapa.get(destino.render_id) ?? []
      lista.push(destino)
      mapa.set(destino.render_id, lista)
    }
    for (const lista of mapa.values()) {
      lista.sort((a, b) => (a.plataforma === b.plataforma ? 0 : a.plataforma === 'facebook' ? -1 : 1))
    }
    return mapa
  })

  totalPublicables = computed(() => this.destinos().filter((d) => esPublicable(d)).length)

  // Igual que totalPublicables, pero acepta también los ya programados —
  // "Programar todo" los reprograma (esProgramable, brief §2).
  totalProgramables = computed(() => this.destinos().filter((d) => esProgramable(d)).length)
  hayProgramados = computed(() => this.destinos().some((d) => d.estado === 'programado'))

  // Tipo compartido por los destinos editables (borrador o programado) para
  // prender el control global: 'post'/'reel' si todos coinciden, 'mixto' si
  // hay de los dos, null si no hay ninguno editable. Los ya publicados/en
  // cola no cuentan (su tipo ya no es editable).
  tipoGlobal = computed<'post' | 'reel' | 'mixto' | null>(() => {
    const editables = this.destinos().filter((d) => esEditable(d.estado))
    if (editables.length === 0) return null
    const tipos = new Set(editables.map((d) => d.tipo_publicacion))
    return tipos.size === 1 ? (tipos.values().next().value as 'post' | 'reel') : 'mixto'
  })

  // Progreso agregado de publicación — mismo criterio que renderProgress()
  // de job-detail (completados = estado terminal, total = todos los que ya
  // entraron al pipeline). 'borrador' y 'programado' quedan afuera a
  // propósito: antes de tocar "Publicar" (o mientras espera su hora), no hay
  // nada "en curso" que mostrar todavía.
  progresoPublicacion = computed(() => {
    const enPipeline = this.destinos().filter((d) => d.estado !== 'borrador' && d.estado !== 'programado')
    const completados = enPipeline.filter((d) => d.estado === 'publicado' || d.estado === 'error').length
    return { completados, total: enPipeline.length }
  })

  // Destinos editables (borrador o programado) que todavía heredan el
  // caption compartido — los de renders en `desvinculados` quedaron fuera
  // desde que el usuario editó ese render a mano.
  private destinosEditablesVinculados = computed(() => {
    const desvinculados = this.desvinculados()
    return this.destinos().filter((d) => esEditable(d.estado) && !desvinculados.has(d.render_id))
  })

  renderSeleccionado = computed(() => this.renderesAceptados().find((r) => r._id === this.seleccionado()) ?? null)
  destinosSeleccionado = computed(() => this.destinosPorRender().get(this.seleccionado() ?? '') ?? [])
  nombrePaginaSeleccionada = computed(() => {
    const render = this.renderSeleccionado()
    if (!render) return ''
    return this.paginasPorId().get(render.pagina_id)?.nombre ?? ''
  })

  // Misma resolución que nombrePaginaSeleccionada, pero para cualquier
  // render por id — la usan la siembra automática y la propagación de
  // hashtags compartidos (sección 5 del spec), que operan sobre todos los
  // renders vinculados, no solo el seleccionado.
  nombrePaginaDeRender(renderId: string): string {
    const render = this.renders().find((r) => r._id === renderId)
    if (!render) return ''
    return this.paginasPorId().get(render.pagina_id)?.nombre ?? ''
  }

  // Misma resolución, para la región de la página de un render — región es
  // opcional (páginas viejas no la tienen poblada), ver hashtagRegion.
  private regionDeRender(renderId: string): string | undefined {
    const render = this.renders().find((r) => r._id === renderId)
    if (!render) return undefined
    return this.paginasPorId().get(render.pagina_id)?.region
  }

  // Los hashtags por defecto de un render: el de su página + el de su
  // región (si tiene). Se agregan encima de los hashtags compartidos/
  // globales, nunca los pisan — ver agregarHashtagPagina.
  private hashtagsDefaultDeRender(renderId: string): string[] {
    return [hashtagPagina(this.nombrePaginaDeRender(renderId)), hashtagRegion(this.regionDeRender(renderId))]
  }

  private conHashtagsDefault(hashtags: string[], renderId: string): string[] {
    return this.hashtagsDefaultDeRender(renderId).reduce((acc, tag) => agregarHashtagPagina(acc, tag), hashtags)
  }

  fbPageIdSeleccionada = computed(() => {
    const render = this.renderSeleccionado()
    if (!render) return ''
    return this.paginasPorId().get(render.pagina_id)?.fb_page_id ?? ''
  })

  titulo = computed(() => {
    const t = this.trabajo()
    return t ? `Publicar — Trabajo #${t._id.slice(-6)}` : 'Publicar'
  })

  subtitulo = computed(() => {
    const renders = this.renderesAceptados()
    const t = this.trabajo()
    if (!t || renders.length === 0) return ''
    const nombres = renders.map((r) => this.paginasPorId().get(r.pagina_id)?.nombre ?? r.pagina_id)
    const unicos = Array.from(new Set(nombres))
    const listado = unicos.length <= 2 ? unicos.join(', ') : `${unicos.slice(0, 2).join(', ')}, +${unicos.length - 2} más`
    return `${renders.length} ${renders.length === 1 ? 'render aceptado' : 'renders aceptados'} · ${listado} · ${t.tipo}`
  })

  constructor() {
    // Cada vez que cambia el render seleccionado, pedimos su preview
    // (mismo endpoint liviano que usa job-detail) para el panel derecho.
    effect(() => {
      const id = this.seleccionado()
      const urlAnterior = untracked(() => this.previewUrl())
      if (urlAnterior) {
        URL.revokeObjectURL(urlAnterior)
      }
      this.previewUrl.set(null)
      if (!id) return

      this.trabajosService.obtenerPreview(id).subscribe({
        next: (blob) => this.previewUrl.set(URL.createObjectURL(blob)),
        error: () => {},
      })
    })

    // Siembra los hashtags por defecto (página + región) en los destinos
    // recién creados (borrador, sin hashtags todavía) — según la página de
    // cada render. Autolimitado: una vez sembrado, el destino deja de tener
    // hashtags.length === 0, así que la próxima corrida del effect ya no lo
    // vuelve a tocar.
    effect(() => {
      const desvinculados = this.desvinculados()
      const pendientesDeSembrar = this.destinos().filter(
        (d) => d.estado === 'borrador' && d.hashtags.length === 0 && !desvinculados.has(d.render_id) && !this.sembrados.has(d._id)
      )
      if (pendientesDeSembrar.length === 0) return

      const tagsPorDestino = new Map<string, string[]>()
      for (const destino of pendientesDeSembrar) {
        const tags = this.hashtagsDefaultDeRender(destino.render_id).filter(Boolean)
        if (tags.length > 0) tagsPorDestino.set(destino._id, tags)
      }
      if (tagsPorDestino.size === 0) return

      this.destinos.update((actual) => actual.map((d) => (tagsPorDestino.has(d._id) ? { ...d, hashtags: tagsPorDestino.get(d._id)! } : d)))

      for (const [destinoId, tags] of tagsPorDestino) {
        // Marcado ANTES de disparar el PATCH — ver el comentario en la
        // declaración de `sembrados`: así el effect no vuelve a intentarlo
        // aunque el resync de error traiga el destino con hashtags: [].
        this.sembrados.add(destinoId)
        this.destinosService.actualizar(this.trabajoId, destinoId, { hashtags: tags }).subscribe({
          error: () => this.destinosService.listar(this.trabajoId).subscribe((destinos) => this.destinos.set(destinos)),
        })
      }
    })

    this.cambioCompartidoSub = this.cambioCompartidoSubject.pipe(debounceTime(500)).subscribe((cambios) => {
      this.persistirCaptionCompartido(cambios)
    })
  }

  ngOnInit(): void {
    this.reloj = setInterval(() => this.ahora.set(new Date()), 30_000)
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
    this.eventosSub?.unsubscribe()
    this.cambioCompartidoSub?.unsubscribe()
    this.websocketService.desconectar()
    if (this.reloj) clearInterval(this.reloj)
    const url = this.previewUrl()
    if (url) URL.revokeObjectURL(url)
  }

  private iniciarParaTrabajo(id: string): void {
    this.trabajoId = id
    this.loading.set(true)
    this.error.set('')
    this.desvinculados.set(new Set())
    this.sembrados = new Set()

    this.paginasService.getPaginas().subscribe({
      next: (paginas) => {
        const mapa = new Map<string, Pagina>()
        for (const pagina of paginas) mapa.set(pagina._id, pagina)
        this.paginasPorId.set(mapa)
      },
      error: () => {},
    })

    this.destinosService.preparar(id).subscribe({
      next: (destinos) => {
        this.destinos.set(destinos)
        this.cargarTrabajo(id)
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 403) {
          this.error.set('No tienes acceso a este trabajo.')
        } else if (err.status === 404) {
          this.error.set('El trabajo no existe.')
        } else {
          this.error.set('No se pudieron preparar las publicaciones. Vuelve a intentarlo más tarde.')
        }
        this.loading.set(false)
      },
    })

    this.websocketService.conectar(id)
    this.eventosSub?.unsubscribe()
    this.eventosSub = this.websocketService.eventosPublicacion().subscribe((evento) => this.onEventoWs(evento))
  }

  private cargarTrabajo(id: string): void {
    this.trabajosService.obtenerTrabajo(id).subscribe({
      next: (data) => {
        this.trabajo.set(data.trabajo)
        this.renders.set(data.renders)
        this.loading.set(false)
        this.seleccionarPrimeroSiNoHay()
      },
      error: () => {
        this.error.set('No se pudo cargar el trabajo. Vuelve a intentarlo más tarde.')
        this.loading.set(false)
      },
    })
  }

  private seleccionarPrimeroSiNoHay(): void {
    if (this.seleccionado() !== null) return
    const primero = this.renderesAceptados()[0]
    if (!primero) return
    this.expandidos.update((actual) => new Set(actual).add(primero._id))
    this.seleccionado.set(primero._id)
  }

  private onEventoWs(evento: PublicacionActualizadaEvent): void {
    if (evento.trabajoId !== this.trabajoId) return

    if (ESTADOS_DESTINO_QUE_REQUIEREN_REFETCH.has(evento.estado)) {
      this.destinosService.listar(this.trabajoId).subscribe({
        next: (destinos) => this.destinos.set(destinos),
        error: () => {},
      })
      return
    }

    this.destinos.update((actual) =>
      actual.map((d) =>
        d._id === evento.destinoId
          ? { ...d, estado: evento.estado, programado_para: evento.estado === 'programado' ? (evento.programadoPara ?? d.programado_para) : undefined }
          : d
      )
    )
  }

  private mergeDestinos(actualizados: Destino[]): void {
    const porId = new Map(actualizados.map((d) => [d._id, d]))
    this.destinos.update((actual) => actual.map((d) => porId.get(d._id) ?? d))
  }

  private marcarProcesando(ids: string[], activo: boolean): void {
    this.procesandoIds.update((actual) => {
      const nuevo = new Set(actual)
      for (const id of ids) {
        if (activo) nuevo.add(id)
        else nuevo.delete(id)
      }
      return nuevo
    })
  }

  toggleExpandido(renderId: string): void {
    this.expandidos.update((actual) => {
      const nuevo = new Set(actual)
      if (nuevo.has(renderId)) nuevo.delete(renderId)
      else nuevo.add(renderId)
      return nuevo
    })
  }

  // El preview de la derecha se dispara al pasar el mouse sobre la card, no
  // al hacer click/expandir — el click solo abre/cierra el acordeón. Antes
  // dependía de "expandir por primera vez", que era inconsistente (no
  // recargaba nada si volvías a abrir una card ya expandida antes, o si
  // primero se cerraba y volvía a abrir).
  onHoverRender(renderId: string): void {
    this.seleccionado.set(renderId)
  }

  cambiarDestino(destinoId: string, cambios: Partial<Pick<Destino, 'incluido' | 'tipo_publicacion'>>): void {
    // Actualización optimista: si el PATCH falla, pedimos la lista real de
    // nuevo en vez de llevar un snapshot manual del valor previo.
    this.destinos.update((actual) => actual.map((d) => (d._id === destinoId ? { ...d, ...cambios } : d)))
    this.destinosService.actualizar(this.trabajoId, destinoId, cambios).subscribe({
      error: () => {
        this.accionError.set('No se pudo guardar el cambio. Intenta de nuevo.')
        this.destinosService.listar(this.trabajoId).subscribe((destinos) => this.destinos.set(destinos))
      },
    })
  }

  guardarCaption(renderId: string, cambios: { caption: string; hashtags: string[] }): void {
    // Este método solo lo dispara RenderCard al perder foco su propio
    // editor — es decir, edición manual del usuario. Desde acá el render
    // deja de heredar el caption compartido (ver desvinculados arriba).
    this.desvinculados.update((actual) => new Set(actual).add(renderId))

    const editables = (this.destinosPorRender().get(renderId) ?? []).filter((d) => esEditable(d.estado))
    for (const destino of editables) {
      this.destinos.update((actual) => actual.map((d) => (d._id === destino._id ? { ...d, ...cambios } : d)))
      this.destinosService.actualizar(this.trabajoId, destino._id, cambios).subscribe({
        error: () => {
          this.accionError.set('No se pudo guardar el caption. Intenta de nuevo.')
          this.destinosService.listar(this.trabajoId).subscribe((destinos) => this.destinos.set(destinos))
        },
      })
    }
  }

  // También es el "Publicar ahora" de un destino ya programado (mismo
  // endpoint, brief §3.2) — un 409 significa que dejó de ser programable
  // mientras esperaba (brief §3.6): se refresca en vez del error genérico.
  publicarDestino(destinoId: string): void {
    this.marcarProcesando([destinoId], true)
    this.destinosService
      .publicarDestino(this.trabajoId, destinoId)
      .pipe(finalize(() => this.marcarProcesando([destinoId], false)))
      .subscribe({
        next: (destino) => this.mergeDestinos([destino]),
        error: (e: HttpErrorResponse) => (e.status === 409 ? this.refrescarPorConflicto() : this.accionError.set('No se pudo publicar. Intenta de nuevo.')),
      })
  }

  // "Publicar" por render: el endpoint ya existía en el servicio sin uso.
  publicarRender(renderId: string): void {
    // Suelta también los programados del render (brief §3.2) — ver esPublicableEnRender().
    const ids = (this.destinosPorRender().get(renderId) ?? []).filter((d) => esPublicableEnRender(d)).map((d) => d._id)
    this.marcarProcesando(ids, true)
    this.destinosService
      .publicarRender(this.trabajoId, renderId)
      .pipe(finalize(() => this.marcarProcesando(ids, false)))
      .subscribe({
        next: (destinos) => this.mergeDestinos(destinos),
        error: () => this.accionError.set('No se pudo publicar el render. Intenta de nuevo.'),
      })
  }

  reintentarDestino(destinoId: string): void {
    this.marcarProcesando([destinoId], true)
    this.destinosService
      .reintentar(this.trabajoId, destinoId)
      .pipe(finalize(() => this.marcarProcesando([destinoId], false)))
      .subscribe({
        next: (destino) => this.mergeDestinos([destino]),
        error: () => this.accionError.set('No se pudo reintentar. Intenta de nuevo.'),
      })
  }

  eliminarDestino(destinoId: string): void {
    if (!window.confirm('¿Eliminar la publicación en Meta? Esta acción no se puede deshacer.')) {
      return
    }
    this.marcarProcesando([destinoId], true)
    this.destinosService
      .eliminarPublicacion(this.trabajoId, destinoId)
      .pipe(finalize(() => this.marcarProcesando([destinoId], false)))
      .subscribe({
        next: (destino) => this.mergeDestinos([destino]),
        error: () => this.accionError.set('No se pudo eliminar la publicación. Intenta de nuevo.'),
      })
  }

  onCambioCompartido(cambios: { caption: string; hashtags: string[] }): void {
    // Reflejo optimista inmediato en cada render todavía vinculado — el
    // efecto de seed de RenderCard (destinos() como input) lo recoge solo,
    // sin plumbing extra. La persistencia real va debounceada abajo. Los
    // hashtags por defecto (página + región) de cada render se agregan
    // encima de lo compartido, nunca lo pisan (conHashtagsDefault).
    for (const destino of this.destinosEditablesVinculados()) {
      const hashtagsFinales = this.conHashtagsDefault(cambios.hashtags, destino.render_id)
      this.destinos.update((actual) => actual.map((d) => (d._id === destino._id ? { ...d, caption: cambios.caption, hashtags: hashtagsFinales } : d)))
    }
    this.cambioCompartidoSubject.next(cambios)
  }

  private persistirCaptionCompartido(cambios: { caption: string; hashtags: string[] }): void {
    for (const destino of this.destinosEditablesVinculados()) {
      const hashtagsFinales = this.conHashtagsDefault(cambios.hashtags, destino.render_id)
      this.destinosService.actualizar(this.trabajoId, destino._id, { caption: cambios.caption, hashtags: hashtagsFinales }).subscribe({
        error: () => this.accionError.set('No se pudo guardar el caption compartido. Intenta de nuevo.'),
      })
    }
  }

  generarCaptions(cambios: { caption: string; hashtags: string[]; tono?: 'serio' | 'informal' }): void {
    if (!cambios.caption.trim() || this.generandoCaptions()) return

    this.generandoCaptions.set(true)
    this.destinosService
      .generarCaptionMasivo(this.trabajoId, cambios.caption, cambios.hashtags, cambios.tono)
      .pipe(finalize(() => this.generandoCaptions.set(false)))
      .subscribe({
        next: (destinos) => {
          // El backend reescribe TODOS los destinos en borrador con
          // exactamente los hashtags compartidos que se mandaron — pisa el
          // hashtag por defecto (página/región) que ya estaba sembrado. Se
          // vuelve a sumar acá encima de lo que devolvió el backend, y se
          // persiste (mismo criterio que onCambioCompartido/persistirCaptionCompartido),
          // para no perderlo la próxima vez que se listen los destinos.
          const aPersistir: Array<{ id: string; hashtags: string[] }> = []
          const conDefaults = destinos.map((d) => {
            if (!esEditable(d.estado)) return d
            const hashtags = this.conHashtagsDefault(d.hashtags, d.render_id)
            if (hashtags.length === d.hashtags.length) return d
            aPersistir.push({ id: d._id, hashtags })
            return { ...d, hashtags }
          })

          this.mergeDestinos(conDefaults)
          for (const { id, hashtags } of aPersistir) {
            this.destinosService.actualizar(this.trabajoId, id, { hashtags }).subscribe({ error: () => {} })
          }

          // El backend reescribe TODOS los destinos en borrador sin excepción
          // (no distingue "desvinculado") — la desvinculación client-side ya
          // no refleja lo que quedó guardado, así que se resetea: volver a
          // tipear en el caption compartido debe propagar de nuevo a todos.
          this.desvinculados.set(new Set())
        },
        error: () => this.accionError.set('No se pudieron generar los captions. Intenta de nuevo.'),
      })
  }

  // Aplica Post/Reel a TODOS los destinos en borrador de una vez. Reusa
  // cambiarDestino por destino (update optimista + PATCH + resync ante
  // error). Reel se ignora para trabajos de imagen (no soportado por Meta),
  // igual que en cada fila. Solo toca los que difieren, para no disparar
  // PATCHs redundantes.
  aplicarTipoGlobal(tipo: 'post' | 'reel'): void {
    if (tipo === 'reel' && this.trabajo()?.tipo === 'imagen') return
    const aCambiar = this.destinos().filter((d) => esEditable(d.estado) && d.tipo_publicacion !== tipo)
    for (const destino of aCambiar) {
      this.cambiarDestino(destino._id, { tipo_publicacion: tipo })
    }
  }

  publicarTodo(): void {
    const ids = this.destinos()
      .filter((d) => esPublicable(d))
      .map((d) => d._id)
    this.marcarProcesando(ids, true)
    this.publicandoTodo.set(true)
    this.destinosService
      .publicarTodo(this.trabajoId)
      .pipe(
        finalize(() => {
          this.marcarProcesando(ids, false)
          this.publicandoTodo.set(false)
        })
      )
      .subscribe({
        next: (destinos) => this.mergeDestinos(destinos),
        error: () => this.accionError.set('No se pudo publicar el trabajo. Intenta de nuevo.'),
      })
  }

  volver(): void {
    this.router.navigate(['/trabajos', this.trabajoId])
  }

  // 409: el destino dejó de ser programable (brief §3.6, ej. alguien más ya
  // lo publicó/canceló) — se refresca el listado en vez de mostrar el error
  // genérico, y el resto de errores se muestran tal cual vienen del backend.
  private errorProgramacion(e: HttpErrorResponse): void {
    if (e.status === 409) {
      this.refrescarPorConflicto()
      return
    }
    this.accionError.set(mensajeErrorProgramacion(e))
  }

  private refrescarPorConflicto(): void {
    this.accionError.set(CONFLICTO)
    this.destinosService.listar(this.trabajoId).subscribe({ next: (d) => this.destinos.set(d), error: () => {} })
  }

  // Abre el modal de programar/reprogramar y aplica el resultado: null si el
  // usuario canceló, un Conflicto si el 409 llegó dentro del propio modal
  // (ProgramarModal ya lo maneja), o el/los Destino actualizados a mergear.
  private async programarConModal(opciones: OpcionesProgramar<Destino | Destino[]>): Promise<void> {
    const r = await abrirProgramarModal(this.modal, opciones)
    if (r === null) return
    if (esConflicto(r)) {
      this.refrescarPorConflicto()
      return
    }
    this.mergeDestinos(Array.isArray(r) ? r : [r])
  }

  programarTodo(): void {
    void this.programarConModal({
      titulo: 'Programar todo el trabajo',
      cantidad: this.totalProgramables(),
      textoConfirmar: `Programar ${this.totalProgramables()}`,
      accion: (v) => this.destinosService.programarTodo(this.trabajoId, v),
    })
  }

  programarRender(renderId: string): void {
    const cantidad = (this.destinosPorRender().get(renderId) ?? []).filter((d) => esProgramable(d)).length
    void this.programarConModal({
      titulo: 'Programar este render',
      cantidad,
      // Las 2 redes de un render pueden salir a la misma hora.
      permiteHoraExacta: true,
      accion: (v) => this.destinosService.programarRender(this.trabajoId, renderId, v),
    })
  }

  programarDestino(destinoId: string, inicial: Ventana | null = null): void {
    void this.programarConModal({
      titulo: inicial ? 'Reprogramar' : 'Programar',
      cantidad: 1,
      inicial,
      textoConfirmar: inicial ? 'Reprogramar' : 'Programar',
      accion: (v) => this.destinosService.programarDestino(this.trabajoId, destinoId, v.inicio),
    })
  }

  reprogramarDestino(destinoId: string): void {
    const actual = this.destinos().find((d) => d._id === destinoId)?.programado_para
    this.programarDestino(destinoId, actual ? { inicio: actual, fin: actual } : null)
  }

  cancelarProgramacionDestino(destinoId: string): void {
    this.marcarProcesando([destinoId], true)
    this.destinosService
      .cancelarProgramacion(this.trabajoId, destinoId)
      .pipe(finalize(() => this.marcarProcesando([destinoId], false)))
      .subscribe({ next: (d) => this.mergeDestinos([d]), error: (e: HttpErrorResponse) => this.errorProgramacion(e) })
  }

  cancelarProgramacionTrabajo(): void {
    if (this.cancelandoProgramacionTrabajo()) return
    if (!window.confirm('¿Cancelar todas las publicaciones programadas de este trabajo? Vuelven a borrador.')) return

    this.cancelandoProgramacionTrabajo.set(true)
    this.destinosService
      .cancelarProgramacionTrabajo(this.trabajoId)
      .pipe(finalize(() => this.cancelandoProgramacionTrabajo.set(false)))
      .subscribe({
        next: (d) => this.mergeDestinos(d),
        error: (e: HttpErrorResponse) => this.errorProgramacion(e),
      })
  }
}
