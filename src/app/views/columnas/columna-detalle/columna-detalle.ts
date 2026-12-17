import { DatePipe } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnDestroy, OnInit, TemplateRef, computed, signal } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap'
import { FotoColumnista } from '@app/components/foto-columnista/foto-columnista'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { ColumnasService } from '@core/services/columnas.service'
import { ColumnasWebsocketService } from '@core/services/columnas-websocket.service'
import { ColumnistasService } from '@core/services/columnistas.service'
import { PaginasService } from '@core/services/paginas.service'
import { Columna, DestinoColumna, ResultadoEliminarColumna } from '@/app/types'
import { Subscription, filter } from 'rxjs'
import { aplicarCambioDeEstado, hayDestinoPublicando, todosLosDestinosSonTerminales } from './columna-detalle-format'
import { abrirProgramarModal } from '@app/components/programar-modal/programar-modal'
import { CONFLICTO, esConflicto, mensajeErrorProgramacion } from '@/app/core/programacion/errores'
import { detalleProgramado } from '@/app/core/programacion/estado-programado'

const INTERVALO_POLLING_MS = 5000

// Etiqueta y color de cada estado de destino.
const ESTADOS: Record<DestinoColumna['estado'], { etiqueta: string; clase: string }> = {
  programado: { etiqueta: 'Programado', clase: 'bg-info-subtle text-info' },
  pendiente: { etiqueta: 'En cola', clase: 'bg-secondary-subtle text-secondary' },
  publicando: { etiqueta: 'Publicando', clase: 'bg-info-subtle text-info' },
  publicado: { etiqueta: 'Publicado', clase: 'bg-success-subtle text-success' },
  error: { etiqueta: 'Error', clase: 'bg-danger-subtle text-danger' },
  despublicado: { etiqueta: 'Despublicado', clase: 'bg-warning-subtle text-warning' },
}

/**
 * Detalle de una columna con el estado de cada medio donde se publica
 * (brief secciones 3 y 4).
 *
 * El progreso llega por WebSocket ('columnaActualizada') con fallback a
 * repolling cada 5 s si el socket no conecta o se cae. Cuando todos los
 * destinos son terminales se corta todo: ya no hay nada que esperar.
 */
@Component({
  selector: 'app-columna-detalle',
  imports: [DatePipe, RouterLink, Icon, PageBreadcrumb, FotoColumnista],
  templateUrl: './columna-detalle.html',
  // El cuerpo llega como HTML del backend, así que no lleva clases del theme:
  // se le da el aire mínimo para que se lea como un artículo.
  styles: `
    .columna-cuerpo :is(h2, h3) {
      margin-top: 1.5rem;
      margin-bottom: 0.5rem;
    }
    .columna-cuerpo p {
      margin-bottom: 1rem;
    }
    .columna-cuerpo blockquote {
      border-inline-start: 3px solid var(--bs-border-color);
      padding-inline-start: 1rem;
      margin-bottom: 1rem;
      color: var(--bs-secondary-color);
    }
  `,
})
export class ColumnaDetalle implements OnInit, OnDestroy {
  columna = signal<Columna | null>(null)
  destinos = signal<DestinoColumna[]>([])
  nombreColumnista = signal('')
  paginasPorId = signal<Map<string, string>>(new Map())

  cargando = signal(true)
  error = signal('')
  avisoDestino = signal('')
  // Un Set y no un solo id: se puede accionar sobre dos medios a la vez, y
  // que termine uno no debe reactivar el botón del otro.
  accionesEnCurso = signal<Set<string>>(new Set())

  // Programación (brief §3.4/3.6): reloj para el "hace X" del badge de
  // destinos programados — se actualiza cada 30s, no en cada change detection.
  ahora = signal(new Date())
  private reloj?: ReturnType<typeof setInterval>
  readonly detalleProgramado = detalleProgramado

  hayProgramados = computed(() => this.destinos().some((d) => d.estado === 'programado'))

  // Resultado de un DELETE que quedó a medias: la columna sigue viva y hay
  // que mostrar en qué medios falló el borrado remoto.
  resultadoEliminar = signal<ResultadoEliminarColumna | null>(null)
  errorEliminar = signal('')
  eliminando = signal(false)

  bloqueadoParaEditar = computed(() => hayDestinoPublicando(this.destinos()))

  // Estado agregado de la columna, para la cabecera.
  resumenEstado = computed(() => {
    const destinos = this.destinos()
    if (destinos.length === 0) return 'Sin medios'

    const cuenta = (estado: DestinoColumna['estado']) => destinos.filter((d) => d.estado === estado).length
    const publicados = cuenta('publicado')
    const conError = cuenta('error')
    const enCurso = cuenta('pendiente') + cuenta('publicando')

    const partes = [`${publicados} de ${destinos.length} publicadas`]
    if (conError > 0) partes.push(`${conError} con error`)
    if (enCurso > 0) partes.push(`${enCurso} en curso`)
    return partes.join(' · ')
  })

  private columnaId = ''
  private suscripcion: Subscription | null = null
  private polling: ReturnType<typeof setInterval> | null = null
  private modalRef: NgbModalRef | null = null

  constructor(
    private servicio: ColumnasService,
    private socket: ColumnasWebsocketService,
    private columnistasService: ColumnistasService,
    private paginasService: PaginasService,
    private route: ActivatedRoute,
    private router: Router,
    private modalService: NgbModal
  ) {}

  ngOnInit(): void {
    this.columnaId = this.route.snapshot.paramMap.get('id') ?? ''
    this.reloj = setInterval(() => this.ahora.set(new Date()), 30_000)

    this.paginasService.getPaginasModoWordpress().subscribe({
      next: (paginas) => this.paginasPorId.set(new Map(paginas.map((p) => [p._id, p.nombre]))),
      error: () => this.paginasPorId.set(new Map()),
    })

    this.cargar(true)
  }

  ngOnDestroy(): void {
    this.detenerSeguimiento()
    if (this.reloj) clearInterval(this.reloj)
  }

  private cargar(primeraVez: boolean): void {
    this.servicio.obtener(this.columnaId).subscribe({
      next: ({ columna, destinos }) => {
        this.columna.set(columna)
        this.destinos.set(destinos)
        this.cargando.set(false)
        if (primeraVez) {
          this.cargarColumnista(columna.columnista_id)
          this.seguirProgreso()
        }
      },
      error: (e: HttpErrorResponse) => {
        this.cargando.set(false)
        if (e.status === 404) this.error.set('Esta columna ya no existe.')
        else if (e.status === 403) this.error.set('No tienes acceso a esta columna.')
        else this.error.set('No se pudo cargar la columna. Vuelve a intentarlo más tarde.')
      },
    })
  }

  private cargarColumnista(columnistaId: string): void {
    this.columnistasService.obtener(columnistaId).subscribe({
      next: (columnista) => this.nombreColumnista.set(columnista.nombre),
      error: () => this.nombreColumnista.set('Columnista desconocido'),
    })
  }

  private seguirProgreso(): void {
    // Se llama al cargar y otra vez después de cada reintento. Sin este
    // corte, un reintento con seguimiento todavía activo pisaría `polling` y
    // `suscripcion`, y el intervalo huérfano sobreviviría a ngOnDestroy
    // pidiendo el detalle cada 5 s para siempre.
    this.detenerSeguimiento()

    // Sin destinos no hay nada que esperar, y todos-terminales tampoco.
    if (this.destinos().length === 0 || todosLosDestinosSonTerminales(this.destinos())) return

    this.socket.conectar()
    this.suscripcion = this.socket
      .eventos()
      .pipe(filter((e) => e.columnaId === this.columnaId))
      .subscribe((evento) => {
        this.destinos.update((lista) => aplicarCambioDeEstado(lista, evento))
        if (todosLosDestinosSonTerminales(this.destinos())) this.detenerSeguimiento()
      })

    // Fallback: si el socket quedó rechazado o se cayó, se repolletea el
    // detalle. Mientras el socket viva, el intervalo no pide nada.
    this.polling = setInterval(() => {
      const estado = this.socket.estadoConexion()()
      if (estado === 'conectado' || estado === 'conectando') return

      this.servicio.obtener(this.columnaId).subscribe({
        next: ({ destinos }) => {
          this.destinos.set(destinos)
          if (todosLosDestinosSonTerminales(destinos)) this.detenerSeguimiento()
        },
        error: () => undefined,
      })
    }, INTERVALO_POLLING_MS)
  }

  private detenerSeguimiento(): void {
    this.suscripcion?.unsubscribe()
    this.suscripcion = null
    if (this.polling !== null) clearInterval(this.polling)
    this.polling = null
    this.socket.desconectar()
  }

  nombreMedio(paginaId: string): string {
    return this.paginasPorId().get(paginaId) ?? 'Medio desconocido'
  }

  etiquetaEstado(estado: DestinoColumna['estado']): string {
    return ESTADOS[estado].etiqueta
  }

  claseEstado(estado: DestinoColumna['estado']): string {
    return ESTADOS[estado].clase
  }

  enCurso(destinoId: string): boolean {
    return this.accionesEnCurso().has(destinoId)
  }

  // --- Programación --------------------------------------------------------
  //
  // Reprogramar toma la ventana de los destinos ya 'programado' (mín/máx de
  // sus programado_para) como valor inicial del modal — si difieren, la
  // ventana inicial cubre el rango completo. `programar()` reemplaza la
  // programación entera de la columna (no por destino individual).

  async reprogramar(): Promise<void> {
    this.avisoDestino.set('')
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
      accion: (v) => this.servicio.programar(this.columnaId, v),
    })
    if (r === null) return
    if (esConflicto(r)) this.avisoDestino.set(CONFLICTO)
    this.cargar(false)
  }

  cancelarProgramacion(): void {
    if (!window.confirm('Los medios programados quedan como "Despublicado". Puedes volver a publicarlos después.')) return

    this.avisoDestino.set('')
    this.servicio.cancelarProgramacion(this.columnaId).subscribe({
      next: () => this.cargar(false),
      error: (e: HttpErrorResponse) => this.errorProgramacion(e),
    })
  }

  publicarAhora(destino: DestinoColumna): void {
    this.avisoDestino.set('')
    this.marcarEnCurso(destino._id, true)
    this.servicio.publicarAhora(this.columnaId, destino._id).subscribe({
      next: (actualizado) => {
        this.reemplazar(actualizado)
        this.marcarEnCurso(destino._id, false)
        this.seguirProgreso()
      },
      error: (e: HttpErrorResponse) => {
        this.marcarEnCurso(destino._id, false)
        this.errorProgramacion(e)
      },
    })
  }

  private errorProgramacion(e: HttpErrorResponse): void {
    this.avisoDestino.set(mensajeErrorProgramacion(e))
    if (e.status === 409) this.cargar(false)
  }

  // Sirve tanto para un destino en 'error' como para republicar uno
  // 'despublicado': el backend acepta los dos.
  reintentar(destino: DestinoColumna): void {
    this.avisoDestino.set('')
    this.marcarEnCurso(destino._id, true)

    this.servicio.reintentar(this.columnaId, destino._id).subscribe({
      next: (actualizado) => {
        this.reemplazar(actualizado)
        this.marcarEnCurso(destino._id, false)
        this.seguirProgreso()
      },
      error: () => {
        this.marcarEnCurso(destino._id, false)
        this.avisoDestino.set(`No se pudo reintentar en ${this.nombreMedio(destino.pagina_id)}.`)
      },
    })
  }

  quitar(destino: DestinoColumna): void {
    const medio = this.nombreMedio(destino.pagina_id)
    const confirmado = window.confirm(`Se borra el post publicado en ${medio}. Después puedes volver a publicarlo.`)
    if (!confirmado) return

    this.avisoDestino.set('')
    this.marcarEnCurso(destino._id, true)

    this.servicio.despublicar(this.columnaId, destino._id).subscribe({
      next: (actualizado) => {
        this.reemplazar(actualizado)
        this.marcarEnCurso(destino._id, false)
      },
      error: (e: HttpErrorResponse) => {
        this.marcarEnCurso(destino._id, false)
        // 502: WordPress falló al borrar. El destino queda intacto a
        // propósito — nunca queda un "despublicado" local con el post vivo.
        if (e.status === 502) {
          this.avisoDestino.set(`WordPress no pudo borrar el post en ${medio}. El destino queda como estaba y puedes volver a intentarlo.`)
          return
        }
        this.avisoDestino.set(e.error?.message ?? `No se pudo quitar la publicación de ${medio}.`)
      },
    })
  }

  abrirEliminar(contenido: TemplateRef<unknown>): void {
    this.resultadoEliminar.set(null)
    this.errorEliminar.set('')
    this.modalRef = this.modalService.open(contenido, { size: 'lg', centered: true, scrollable: true })

    // Cerrar con ESC o clic afuera no pasa por cerrarEliminar(): la recarga
    // tras un borrado parcial se engancha acá, que cubre todas las salidas.
    this.modalRef.result.then(
      () => this.alCerrarseElModal(),
      () => this.alCerrarseElModal()
    )
  }

  cerrarEliminar(): void {
    this.modalRef?.dismiss()
  }

  private alCerrarseElModal(): void {
    this.modalRef = null
    // Si el borrado quedó a medias, lo que quedó vivo cambió: se recarga.
    if (this.resultadoEliminar()) this.cargar(false)
  }

  eliminar(): void {
    this.eliminando.set(true)
    this.errorEliminar.set('')

    this.servicio.eliminar(this.columnaId).subscribe({
      next: (resultado) => {
        this.eliminando.set(false)
        if (resultado.columnaEliminada) {
          this.modalRef?.close()
          this.router.navigate(['/columnas'])
          return
        }
        // Quedó a medias: la columna y los destinos fallidos sobreviven a
        // propósito, para que un post que no se pudo borrar conserve su
        // registro. Repetir el DELETE reintenta solo lo que quedó.
        this.resultadoEliminar.set(resultado)
      },
      // Falla de transporte: el backend no llegó a decir qué pasó con cada
      // medio. No se inventa un resultado parcial vacío, que mostraría "la
      // columna sigue existiendo porque falló en algunos medios" sin que la
      // respuesta lo haya dicho nunca.
      error: () => {
        this.eliminando.set(false)
        this.errorEliminar.set('No se pudo eliminar la columna. Vuelve a intentarlo.')
      },
    })
  }

  fallidos(): Array<{ paginaId: string; borrado: boolean; error?: string }> {
    return this.resultadoEliminar()?.resultadosPorPagina.filter((r) => !r.borrado) ?? []
  }

  borrados(): Array<{ paginaId: string; borrado: boolean; error?: string }> {
    return this.resultadoEliminar()?.resultadosPorPagina.filter((r) => r.borrado) ?? []
  }

  private marcarEnCurso(destinoId: string, enCurso: boolean): void {
    this.accionesEnCurso.update((actuales) => {
      const next = new Set(actuales)
      if (enCurso) next.add(destinoId)
      else next.delete(destinoId)
      return next
    })
  }

  private reemplazar(destino: DestinoColumna): void {
    this.destinos.update((lista) => lista.map((d) => (d._id === destino._id ? destino : d)))
  }
}
