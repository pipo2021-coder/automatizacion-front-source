import { Injectable, Signal, signal } from '@angular/core'
import { io, Socket } from 'socket.io-client'
import { environment } from '@/environments/environment'
import { AuthService } from '@/app/core/services/auth.service'
import { ColumnaEstadoCambio, EstadoConexionSocket } from '@/app/types'
import { Observable, Subject } from 'rxjs'

// Misma heurística que NotasPrensaWebsocketService: si el socket cae sin
// haber recibido ningún evento dentro de esta ventana desde el connect, se
// asume rechazo por auth (el server desconecta sin emitir error explícito).
const VENTANA_RECHAZO_MS = 1500

/**
 * Progreso en vivo de columnas de opinión vía WebSocket (brief sección 4).
 * Espejo de NotasPrensaWebsocketService con el evento 'columnaActualizada':
 * misma conexión y misma autenticación.
 *
 * Conexión "modo lista": sin id puntual en el query — el server une el socket
 * a las rooms del usuario a partir del token, así que un mismo socket recibe
 * eventos de cualquier columna suya. El consumidor filtra por columnaId.
 *
 * No deduplica ni interpreta los eventos.
 */
@Injectable({
  providedIn: 'root',
})
export class ColumnasWebsocketService {
  private socket: Socket | null = null
  private readonly eventosSubject = new Subject<ColumnaEstadoCambio>()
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

    this.socket.on('columnaActualizada', (payload: ColumnaEstadoCambio) => {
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

  /** Stream de eventos 'columnaActualizada' tal cual llegan, sin deduplicar. */
  eventos(): Observable<ColumnaEstadoCambio> {
    return this.eventosSubject.asObservable()
  }

  /** Estado de la conexión: úsalo para decidir fallback a polling. */
  estadoConexion(): Signal<EstadoConexionSocket> {
    return this._estadoConexion.asReadonly()
  }
}
