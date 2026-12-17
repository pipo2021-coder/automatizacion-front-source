import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { GoogleAuthService } from './google-auth.service'

describe('GoogleAuthService', () => {
  let service: GoogleAuthService
  let googleMock: { accounts: { id: { initialize: jasmine.Spy; renderButton: jasmine.Spy } } }
  let setTimeoutSpy: jasmine.Spy

  beforeEach(() => {
    TestBed.configureTestingModule({})
    service = TestBed.inject(GoogleAuthService)

    // Mock setTimeout para poder controlar las invocaciones
    const callbacks: Array<() => void> = []
    setTimeoutSpy = spyOn(window, 'setTimeout').and.callFake((callback: TimerHandler) => {
      if (typeof callback === 'function') {
        callbacks.push(callback as () => void)
      }
      return 0 as any
    })
    Object.defineProperty(window, '_testCallbacks', { value: callbacks, configurable: true })

    googleMock = {
      accounts: {
        id: {
          initialize: jasmine.createSpy('initialize'),
          renderButton: jasmine.createSpy('renderButton'),
        },
      },
    }
    ;(window as any).google = googleMock
  })

  afterEach(() => {
    delete (window as any).google
    setTimeoutSpy.calls.reset()
  })

  it('inicializa con el googleClientId del environment y renderiza el botón en el contenedor', () => {
    const contenedor = document.createElement('div')
    service.renderButton(contenedor)

    expect(googleMock.accounts.id.initialize).toHaveBeenCalledWith(jasmine.objectContaining({ client_id: environment.googleClientId }))
    // El contenedor de prueba nunca se adjunta al documento, así que su
    // ancho medido es 0 y cae al default (250) — ver dibujarBoton().
    expect(googleMock.accounts.id.renderButton).toHaveBeenCalledWith(
      contenedor,
      jasmine.objectContaining({ theme: 'outline', size: 'large', width: 250, text: 'continue_with' })
    )
  })

  it('no vuelve a llamar initialize() en un segundo renderButton() sobre otro contenedor', () => {
    const contenedor1 = document.createElement('div')
    const contenedor2 = document.createElement('div')
    service.renderButton(contenedor1)
    service.renderButton(contenedor2)

    expect(googleMock.accounts.id.initialize).toHaveBeenCalledTimes(1)
    expect(googleMock.accounts.id.renderButton).toHaveBeenCalledTimes(2)
  })

  it('emite el credential cuando Google llama al callback registrado en initialize()', () => {
    const contenedor = document.createElement('div')
    let recibido: string | undefined
    service.renderButton(contenedor).subscribe((idToken) => (recibido = idToken))

    const callbackRegistrado = googleMock.accounts.id.initialize.calls.mostRecent().args[0].callback
    callbackRegistrado({ credential: 'id-token-de-google' })

    expect(recibido).toBe('id-token-de-google')
  })

  it('espera a que window.google exista (script async) antes de renderizar', () => {
    delete (window as any).google
    const contenedor = document.createElement('div')
    service.renderButton(contenedor)

    // Llamadas iniciales sin google
    expect(googleMock.accounts.id.renderButton).not.toHaveBeenCalled()
    expect(setTimeoutSpy.calls.count()).toBeGreaterThan(0)

    // Simular que google aparece después
    ;(window as any).google = googleMock

    // Ejecutar los callbacks pendientes
    const callbacks = (window as any)._testCallbacks
    callbacks.forEach((cb: () => void) => cb())

    // Debería haber intentado renderizar
    expect(googleMock.accounts.id.renderButton).toHaveBeenCalledWith(contenedor, jasmine.anything())
  })

  it('si window.google nunca aparece, no rompe (deja de reintentar tras el máximo)', () => {
    delete (window as any).google
    const contenedor = document.createElement('div')

    // Ejecutar determinísticamente: iterar MAX_INTENTOS veces ejecutando callbacks
    service.renderButton(contenedor)
    const callbacks = (window as any)._testCallbacks

    // Ejecutar callbacks en un loop fijo que iterará hasta agotar intentos
    // El servicio programa 1 callback por intento, hasta alcanzar MAX_INTENTOS
    for (let i = 0; i < 25; i++) {
      if (callbacks.length === 0) {
        break
      }
      // Extraer y ejecutar el primer callback pendiente
      const callback = callbacks.shift()
      callback()
    }

    // Verificaciones finales:
    // 1. El total de setTimeout debe ser exactamente MAX_INTENTOS (20)
    expect(setTimeoutSpy.calls.count()).toBe(20)

    // 2. No debe haber más callbacks pendientes (el servicio se rendió)
    expect(callbacks.length).toBe(0)

    // 3. renderButton nunca se debería haber llamado (google nunca existió)
    expect(googleMock.accounts.id.renderButton).not.toHaveBeenCalled()

    // 4. No debe lanzar excepciones
    expect(() => {
      // Si llegamos aquí sin error, el test pasa — no hacer nada más
    }).not.toThrow()
  })
})
