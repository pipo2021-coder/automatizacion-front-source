import { Injectable, Signal, signal } from '@angular/core'
import { io, Socket } from 'socket.io-client'
import { environment } from '@/environments/environment'
import { AuthService } from '@/app/core/services/auth.service'
import { EstadoConexionSocket, NotaWordpressEstadoCambio } from '@/app/types'
import { Observable, Subject } from 'rxjs'

// Misma heurística que RenderWebsocketService: si el socket cae sin haber
// recibido ningún evento dentro de esta ventana desde el connect, se asume
// rechazo por auth (el server desconecta sin emitir error explícito).
const VENTANA_RECHAZO_MS = 1500

/**
 * Progreso en vivo de notas de prensa (WordPress) vía WebSocket, contra el
 * `orchestrator` (brief sección 2.4). Conexión "modo lista": sin
 * `query.trabajoId` — el server une el socket a las rooms `usuario:<id>`/
 * `admin:progreso` a partir del token, no de un id puntual, así que un
 * mismo socket recibe eventos de cualquier nota del usuario.
 *
 * No deduplica ni interpreta los eventos 'notaWordpressActualizada' — el
 * consumidor decide qué hacer con cada uno.
 */
@Injectable({
  providedIn: 'root',
})
export class NotasPrensaWebsocketService {
  private socket: Socket | null = null
  private readonly eventosSubject = new Subject<NotaWordpressEstadoCambio>()
  private readonly _estadoConexion = signal<EstadoConexionSocket>('desconectado')

  private conectadoEnMs: number | null = null
  private recibioEvento = false
  private desconexionManual = false

  constructor(private authService: AuthService) {}

  /** Abre el socket. Si ya había una conexión abierta, la cierra primero. */
  conectar(): void {
    this.desconectar()

    const token = this.authService.getToken()
    if (!token) {
      this._estadoConexion.set('rechazado')
      return
    }

    this.desconexionManual = false
    this.recibioEvento = false
    this.conectadoEnMs = null
    this._estadoConexion.set('conectando')

    this.socket = io(environment.apiUrl, {
      auth: { token },
    })

    this.socket.on('connect', () => {
      this.conectadoEnMs = Date.now()
      this._estadoConexion.set('conectado')
    })

    this.socket.on('notaWordpressActualizada', (payload: NotaWordpressEstadoCambio) => {
      this.recibioEvento = true
      this.eventosSubject.next(payload)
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

  /** Stream de eventos 'notaWordpressActualizada' tal cual llegan, sin deduplicar. */
  eventos(): Observable<NotaWordpressEstadoCambio> {
    return this.eventosSubject.asObservable()
  }

  /** Estado de la conexión: úsalo para decidir fallback a polling. */
  estadoConexion(): Signal<EstadoConexionSocket> {
    return this._estadoConexion.asReadonly()
  }
}
