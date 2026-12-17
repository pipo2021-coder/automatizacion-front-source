import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { environment } from '@/environments/environment'
import { AuthService } from './auth.service'

describe('AuthService', () => {
  let service: AuthService
  let httpMock: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: Router, useValue: { navigate: () => {} } }],
    })
    service = TestBed.inject(AuthService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('registro() hace POST /auth/registro con email y password, sin tocar localStorage', () => {
    spyOn(localStorage, 'setItem')
    let recibido: { mensaje: string } | undefined
    service.registro('nueva@ejemplo.com', 'password123').subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/registro`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({ email: 'nueva@ejemplo.com', password: 'password123' })
    expect(req.request.headers.has('Authorization')).toBeFalse()
    req.flush({ mensaje: 'Si el correo está registrado, vas a recibir un mail de confirmación en breve.' })

    expect(recibido?.mensaje).toContain('Si el correo está registrado')
    expect(localStorage.setItem).not.toHaveBeenCalled()
  })

  it('confirmar() hace POST /auth/confirmar con el token', () => {
    let recibido: { mensaje: string } | undefined
    service.confirmar('tok-123').subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/confirmar`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({ token: 'tok-123' })
    req.flush({ mensaje: 'Correo confirmado.' })

    expect(recibido?.mensaje).toBe('Correo confirmado.')
  })

  it('reenviarConfirmacion() hace POST /auth/reenviar-confirmacion con el email', () => {
    service.reenviarConfirmacion('vos@ejemplo.com').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/reenviar-confirmacion`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({ email: 'vos@ejemplo.com' })
    req.flush({ mensaje: 'ok' })
  })

  it('olvidePassword() hace POST /auth/olvide-password con el email', () => {
    service.olvidePassword('vos@ejemplo.com').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/olvide-password`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({ email: 'vos@ejemplo.com' })
    req.flush({ mensaje: 'ok' })
  })

  it('restablecerPassword() hace POST /auth/restablecer-password con token y password', () => {
    service.restablecerPassword('tok-456', 'nuevaPassword123').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/restablecer-password`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({ token: 'tok-456', password: 'nuevaPassword123' })
    req.flush({ mensaje: 'ok' })
  })

  it('loginConGoogle() hace POST /auth/google con el idToken y guarda el accessToken en localStorage', () => {
    spyOn(localStorage, 'setItem')
    let recibido: { accessToken: string } | undefined
    service.loginConGoogle('id-token-de-google').subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/google`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({ idToken: 'id-token-de-google' })
    req.flush({ accessToken: 'jwt-real' })

    expect(recibido?.accessToken).toBe('jwt-real')
    expect(localStorage.setItem).toHaveBeenCalledWith('token', 'jwt-real')
  })
})
