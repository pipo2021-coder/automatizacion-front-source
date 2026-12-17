import { Injectable, Signal, signal } from '@angular/core'
import { Subscription } from 'rxjs'
import { io, Socket } from 'socket.io-client'
import { environment } from '@/environments/environment'
import { AuthService } from '@core/services/auth.service'
import { DestinosService } from '@core/services/destinos.service'
import { TrabajosService } from '@core/services/trabajos.service'
import { ProgresoPublicacionesEvent, ProgresoPublicacionInfo, ProgresoTrabajoEvent, ProgresoTrabajoInfo, Trabajo } from '@/app/types'
import { actualizarProgreso, actualizarPublicaciones, registrarTrabajo } from './trabajos-progreso.reducer'

// Misma heurística que RenderWebsocketService (job-detail): si el socket cae
// sin haber recibido ningún evento dentro de esta ventana desde el connect,
// se asume rechazo por auth. No se comparte código con RenderWebsocketService
// a propósito — es una conexión completamente independiente (ver spec
// sección 5.2).
const TIMEOUT_FALLBACK_MS = 4000
const POLLING_INTERVAL_MS = 5000

const ESTADOS_EN_PROCESO = new Set(['pendiente', 'renderizando'])

// Estados de los que un trabajo ya no sale: se limpian del widget. Incluye
// 'error_descarga' — un trabajo que falló bajando el video nunca llega a
// crear renders, así que se queda en 0/0 y el conteo no lo puede sacar.
const ESTADOS_TERMINALES = new Set(['completo', 'error_generando_textos', 'error_descarga'])

@Injectable({
  providedIn: 'root',
})
export class TrabajosProgresoService {
  private readonly _trabajosCorriendo = signal<Map<string, ProgresoTrabajoInfo>>(new Map())
  readonly trabajosCorriendo: Signal<Map<string, ProgresoTrabajoInfo>> = this._trabajosCorriendo.asReadonly()

  private readonly _publicacionesEnCurso = signal<Map<string, ProgresoPublicacionInfo>>(new Map())
  readonly publicacionesEnCurso: Signal<Map<string, ProgresoPublicacionInfo>> = this._publicacionesEnCurso.asReadonly()

  private socket: Socket | null = null
  private iniciado = false
  private conectadoEnMs: number | null = null
  private pollingIntervalId: ReturnType<typeof setInterval> | null = null
  private fallbackTimeoutId: ReturnType<typeof setTimeout> | null = null
  private subscriptions = new Subscription()

  // Computados de forma síncrona en cada refrescarDesdeRest() (ver ese
  // método) — evitan que el polling se detenga antes de tiempo mientras la
  // otra mitad (trabajos o publicaciones) todavía no resolvió su request.
  private huboTrabajosQueSeguir = true
  private huboPublicacionesQueSeguir = true

  constructor(
    private authService: AuthService,
    private trabajosService: TrabajosService,
    private destinosService: DestinosService
  ) {}

  // Idempotente: MainLayout la llama en ngOnInit, y la misma instancia de
  // MainLayout queda montada durante toda la sesión autenticada (las rutas
  // hijas comparten el mismo nodo de ruta) — no debe reconectar en cada
  // navegación interna.
  iniciar(): void {
    if (this.iniciado) return
    this.iniciado = true

    this.refrescarDesdeRest()
    this.conectarSocket()
  }

  detener(): void {
    if (this.socket) {
      this.socket.removeAllListeners()
      this.socket.disconnect()
      this.socket = null
    }

    this.detenerPolling()

    if (this.fallbackTimeoutId !== null) {
      clearTimeout(this.fallbackTimeoutId)
      this.fallbackTimeoutId = null
    }

    this.subscriptions.unsubscribe()
    this.subscriptions = new Subscription()

    this._trabajosCorriendo.set(new Map())
    this._publicacionesEnCurso.set(new Map())
    this.huboTrabajosQueSeguir = true
    this.huboPublicacionesQueSeguir = true
    this.iniciado = false
  }

  // create-render ya tiene el Trabajo completo apenas responde POST /trabajos
  // — lo registra de inmediato en vez de esperar el primer evento de socket
  // (que no trae descripcion/tipo, ver actualizarProgreso()).
  registrarTrabajoNuevo(trabajo: Trabajo): void {
    this._trabajosCorriendo.update((actual) =>
      registrarTrabajo(actual, trabajo._id, {
        contexto: trabajo.contexto,
        tipo: trabajo.tipo,
        completados: 0,
        total: trabajo.paginas_ids.length,
      })
    )
  }

  // Fuente de verdad cuando no hay socket vivo: GET /trabajos (bulk) para
  // saber qué está procesando, más un GET /trabajos/:id por cada uno
  // (propio o ya trackeado) para el progreso real — GET /trabajos no expone
  // conteo de renders, solo GET /trabajos/:id lo tiene (ver contrato 5.4).
  // En paralelo, GET /destinos/en-progreso trae el snapshot completo de
  // publicaciones de una sola vez (no necesita un detalle por trabajo, a
  // diferencia de renders).
  private refrescarDesdeRest(): void {
    const subTrabajos = this.trabajosService.listarTrabajos().subscribe({
      next: (trabajos) => {
        const procesandoIds = new Set(trabajos.filter((t) => t.estado_general === 'procesando').map((t) => t._id))
        const idsARefrescar = new Set([...procesandoIds, ...this._trabajosCorriendo().keys()])
        this.huboTrabajosQueSeguir = idsARefrescar.size > 0

        for (const trabajo of trabajos) {
          if (!idsARefrescar.has(trabajo._id)) continue

          if (ESTADOS_TERMINALES.has(trabajo.estado_general)) {
            this._trabajosCorriendo.update((actual) => {
              if (!actual.has(trabajo._id)) return actual
              const siguiente = new Map(actual)
              siguiente.delete(trabajo._id)
              return siguiente
            })
            continue
          }

          this.refrescarDetalle(trabajo)
        }

        this.detenerPollingSiNadaQueSeguir()
      },
      // No mutamos estado: si este poll bulk falla, el próximo tick del
      // intervalo de polling reintenta solo (no hay nada que "revertir").
      error: () => {},
    })
    this.subscriptions.add(subTrabajos)

    const subPublicaciones = this.destinosService.enProgreso().subscribe({
      next: (entradas) => {
        const mapa = new Map<string, ProgresoPublicacionInfo>()
        for (const entrada of entradas) {
          mapa.set(entrada.trabajoId, { contexto: entrada.contexto, publicando: entrada.publicando })
        }
        this._publicacionesEnCurso.set(mapa)
        this.huboPublicacionesQueSeguir = mapa.size > 0

        this.detenerPollingSiNadaQueSeguir()
      },
      error: () => {},
    })
    this.subscriptions.add(subPublicaciones)
  }

  private detenerPollingSiNadaQueSeguir(): void {
    if (!this.huboTrabajosQueSeguir && !this.huboPublicacionesQueSeguir) {
      this.detenerPolling()
    }
  }

  private refrescarDetalle(trabajo: Trabajo): void {
    const sub = this.trabajosService.obtenerTrabajo(trabajo._id).subscribe({
      next: ({ renders }) => {
        const completados = renders.filter((r) => !ESTADOS_EN_PROCESO.has(r.estado)).length
        this._trabajosCorriendo.update((actual) =>
          registrarTrabajo(actual, trabajo._id, {
            contexto: trabajo.contexto,
            tipo: trabajo.tipo,
            completados,
            total: renders.length,
          })
        )
      },
      // No podemos mostrar progreso válido de un trabajo cuyo detalle falla
      // (403/404/500) — mejor sacarlo del mapa que dejar un valor stale.
      error: () => {
        this._trabajosCorriendo.update((actual) => {
          if (!actual.has(trabajo._id)) return actual
          const siguiente = new Map(actual)
          siguiente.delete(trabajo._id)
          return siguiente
        })
      },
    })
    this.subscriptions.add(sub)
  }

  private conectarSocket(): void {
    const token = this.authService.getToken()
    if (!token) return

    this.conectadoEnMs = null

    this.socket = io(environment.apiUrl, {
      auth: { token },
      query: {},
    })

    this.socket.on('connect', () => {
      // Solo marca el handshake — NO detiene el polling acá. Un connect
      // exitoso no prueba que el backend emita 'progresoTrabajo'/
      // 'progresoPublicaciones' (ver onProgresoTrabajo/onProgresoPublicaciones,
      // que son quienes realmente lo detienen).
      this.conectadoEnMs = Date.now()
    })

    this.socket.on('progresoTrabajo', (evento: ProgresoTrabajoEvent) => {
      this.onProgresoTrabajo(evento)
    })

    this.socket.on('progresoPublicaciones', (evento: ProgresoPublicacionesEvent) => {
      this.onProgresoPublicaciones(evento)
    })

    this.socket.on('disconnect', () => {
      this.iniciarPolling()
    })

    this.socket.on('connect_error', () => {
      this.iniciarPolling()
    })

    this.fallbackTimeoutId = setTimeout(() => {
      if (this.conectadoEnMs === null) {
        this.iniciarPolling()
      }
    }, TIMEOUT_FALLBACK_MS)
  }

  private onProgresoTrabajo(evento: ProgresoTrabajoEvent): void {
    // Solo un evento real de progreso prueba que el backend soporta el
    // contrato de socket "modo lista" (spec sección 4) — el 'connect' del
    // handshake por sí solo no lo garantiza (ver comentario en conectarSocket).
    this.detenerPolling()

    const { mapa, desconocido } = actualizarProgreso(this._trabajosCorriendo(), evento)
    this._trabajosCorriendo.set(mapa)

    if (!desconocido) return

    // Carrera rara (spec 5.1.1): otra pestaña/sesión creó el trabajo y el
    // primer evento nos llegó antes de tener su metadata.
    const sub = this.trabajosService.obtenerTrabajo(evento.trabajoId).subscribe({
      next: ({ trabajo }) => {
        this._trabajosCorriendo.update((actual) =>
          registrarTrabajo(actual, trabajo._id, {
            contexto: trabajo.contexto,
            tipo: trabajo.tipo,
            completados: evento.completados,
            total: evento.total,
          })
        )
      },
      // Si ni el fallback puede resolver metadata, no hay nada mostrable.
      error: () => {},
    })
    this.subscriptions.add(sub)
  }

  private onProgresoPublicaciones(evento: ProgresoPublicacionesEvent): void {
    // Mismo criterio que onProgresoTrabajo: cualquier evento real prueba
    // que el socket "modo lista" está funcionando.
    this.detenerPolling()
    this._publicacionesEnCurso.update((actual) => actualizarPublicaciones(actual, evento))
  }

  private iniciarPolling(): void {
    if (this.pollingIntervalId !== null) return

    this.pollingIntervalId = setInterval(() => {
      this.refrescarDesdeRest()
    }, POLLING_INTERVAL_MS)
  }

  private detenerPolling(): void {
    if (this.pollingIntervalId !== null) {
      clearInterval(this.pollingIntervalId)
      this.pollingIntervalId = null
    }
  }
}
