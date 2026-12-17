import { Injectable, Signal, signal } from '@angular/core'
import { io, Socket } from 'socket.io-client'
import { environment } from '@/environments/environment'
import { AuthService } from '@/app/core/services/auth.service'
import { EstadoConexionSocket, PublicacionActualizadaEvent, RenderActualizadoEvent } from '@/app/types'
import { Observable, Subject } from 'rxjs'

// Ventana de tiempo desde el "connect" dentro de la cual, si el socket se
// cae sin haber recibido ningún evento de negocio, se asume que el server
// lo rechazó por auth/ownership (el contrato dice que el server desconecta
// sin emitir error explícito al validar token+ownership al conectar).
const VENTANA_RECHAZO_MS = 1500

/**
 * Progreso en vivo de un trabajo vía WebSocket (socket.io), contra el
 * `orchestrator` (contrato en the project notes sección 5.7).
 *
 * No deduplica ni interpreta los eventos 'renderActualizado' — el backend
 * emite al menos 2 por render (ej. 'renderizando' y luego el estado final),
 * el consumidor decide qué hacer con cada uno.
 */
@Injectable({
  providedIn: 'root',
})
export class RenderWebsocketService {
  private socket: Socket | null = null
  private readonly eventosSubject = new Subject<RenderActualizadoEvent>()
  private readonly eventosPublicacionSubject = new Subject<PublicacionActualizadaEvent>()
  private readonly _estadoConexion = signal<EstadoConexionSocket>('desconectado')

  private conectadoEnMs: number | null = null
  private recibioEvento = false
  private desconexionManual = false

  constructor(private authService: AuthService) {}

  /**
   * Abre el socket para seguir el progreso de `trabajoId`. Si ya había una
   * conexión abierta (de este u otro trabajo), la cierra primero.
   */
  conectar(trabajoId: string): void {
    this.desconectar()

    const token = this.authService.getToken()
    if (!token) {
      // Sin token no tiene sentido ni intentar: el server lo va a rechazar
      // igual al validar el handshake. Ahorramos el roundtrip y dejamos
      // el mismo estado observable que un rechazo real.
      this._estadoConexion.set('rechazado')
      return
    }

    this.desconexionManual = false
    this.recibioEvento = false
    this.conectadoEnMs = null
    this._estadoConexion.set('conectando')

    this.socket = io(environment.apiUrl, {
      auth: { token },
      query: { trabajoId },
    })

    this.socket.on('connect', () => {
      this.conectadoEnMs = Date.now()
      this._estadoConexion.set('conectado')
    })

    this.socket.on('renderActualizado', (payload: RenderActualizadoEvent) => {
      this.recibioEvento = true
      this.eventosSubject.next(payload)
    })

    this.socket.on('publicacionActualizada', (payload: PublicacionActualizadaEvent) => {
      this.recibioEvento = true
      this.eventosPublicacionSubject.next(payload)
    })

    this.socket.on('disconnect', () => {
      if (this.desconexionManual) {
        this._estadoConexion.set('desconectado')
        return
      }

      const cayoInmediatamenteTrasConectar =
        this.conectadoEnMs !== null && !this.recibioEvento && Date.now() - this.conectadoEnMs < VENTANA_RECHAZO_MS

      this._estadoConexion.set(cayoInmediatamenteTrasConectar ? 'rechazado' : 'desconectado')
    })

    this.socket.on('connect_error', () => {
      this._estadoConexion.set('desconectado')
    })
  }

  /** Cierra el socket explícitamente (llamar desde ngOnDestroy del componente). */
  desconectar(): void {
    this.desconexionManual = true

    if (this.socket) {
      this.socket.removeAllListeners()
      this.socket.disconnect()
      this.socket = null
    }

    this._estadoConexion.set('desconectado')
  }

  /**
   * Join opcional a la room del trabajo sin reconectar el socket entero.
   * No es obligatorio para el flujo principal (conectar() ya manda
   * `query.trabajoId` en el handshake).
   */
  suscribirTrabajo(trabajoId: string): void {
    this.socket?.emit('suscribirTrabajo', trabajoId)
  }

  /** Stream de eventos 'renderActualizado' tal cual llegan, sin deduplicar. */
  eventos(): Observable<RenderActualizadoEvent> {
    return this.eventosSubject.asObservable()
  }

  /** Stream de eventos 'publicacionActualizada' tal cual llegan, sin deduplicar. */
  eventosPublicacion(): Observable<PublicacionActualizadaEvent> {
    return this.eventosPublicacionSubject.asObservable()
  }

  /** Estado de la conexión: úsalo para decidir fallback a polling. */
  estadoConexion(): Signal<EstadoConexionSocket> {
    return this._estadoConexion.asReadonly()
  }
}
