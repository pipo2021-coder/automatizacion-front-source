import { Injectable } from '@angular/core'
import { Observable, Subject } from 'rxjs'
import { environment } from '@/environments/environment'

const MAX_INTENTOS = 20
const INTERVALO_MS = 100

/**
 * Envuelve Google Identity Services (script suelto cargado en index.html,
 * ver the project notes §16 tras esta fase) — sin librería de Angular para OAuth,
 * solo google.accounts.id.*.
 */
@Injectable({
  providedIn: 'root',
})
export class GoogleAuthService {
  private inicializado = false
  private readonly credencialSubject = new Subject<string>()

  renderButton(container: HTMLElement): Observable<string> {
    this.esperarScriptYRenderizar(container, 0)
    return this.credencialSubject.asObservable()
  }

  // El script es async/defer — puede no estar listo todavía cuando el
  // componente monta. Reintenta con un poll corto en vez de sumar una
  // librería solo para esperar un script externo.
  private esperarScriptYRenderizar(container: HTMLElement, intentos: number): void {
    const google = (window as any).google

    if (!google?.accounts?.id) {
      if (intentos >= MAX_INTENTOS) return
      setTimeout(() => this.esperarScriptYRenderizar(container, intentos + 1), INTERVALO_MS)
      return
    }

    if (!this.inicializado) {
      google.accounts.id.initialize({
        client_id: environment.googleClientId,
        callback: ({ credential }: { credential: string }) => this.credencialSubject.next(credential),
      })
      this.inicializado = true
    }

    this.dibujarBoton(container, google)
  }

  // El botón de Google es un iframe de ancho fijo en píxeles — la API no
  // acepta '100%' (lo ignora y cae a un ancho angosto por defecto, que en
  // pantallas chicas trunca el texto "Continuar con Google"). Hay que medir
  // el contenedor real y volver a dibujar si cambia (resize, rotación).
  actualizarAncho(container: HTMLElement): void {
    const google = (window as any).google
    if (!google?.accounts?.id) return
    this.dibujarBoton(container, google)
  }

  private dibujarBoton(container: HTMLElement, google: any): void {
    container.innerHTML = ''
    const anchoMedido = Math.round(container.getBoundingClientRect().width)
    const ancho = Math.min(400, Math.max(200, anchoMedido || 250))
    google.accounts.id.renderButton(container, { theme: 'outline', size: 'large', width: ancho, text: 'continue_with' })
  }
}
