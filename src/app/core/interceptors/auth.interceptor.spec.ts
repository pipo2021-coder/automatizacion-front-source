import { provideHttpClient, withInterceptors } from '@angular/common/http'
import { HttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { AuthService } from '@core/services/auth.service'
import { authInterceptor } from './auth.interceptor'

describe('authInterceptor', () => {
  let http: HttpClient
  let httpMock: HttpTestingController
  let authService: AuthService

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        AuthService,
      ],
    })
    http = TestBed.inject(HttpClient)
    httpMock = TestBed.inject(HttpTestingController)
    authService = TestBed.inject(AuthService)

    // Simular un token guardado (como si el usuario hubiera hecho login antes)
    spyOn(authService, 'getToken').and.returnValue('fake-jwt-token')
  })

  afterEach(() => {
    httpMock.verify()
  })

  describe('Requests normales de API', () => {
    it('agrega Authorization: Bearer <token> a un request normal si hay token', () => {
      http.get('/api/algo').subscribe()
      const req = httpMock.expectOne('/api/algo')
      expect(req.request.headers.get('Authorization')).toBe('Bearer fake-jwt-token')
    })

    it('no agrega Authorization si no hay token', () => {
      ;(authService.getToken as jasmine.Spy).and.returnValue(null)
      http.get('/api/algo').subscribe()
      const req = httpMock.expectOne('/api/algo')
      expect(req.request.headers.has('Authorization')).toBeFalse()
    })
  })

  describe('Rutas de autenticación (sin Bearer)', () => {
    const rutasSinAuth = [
      '/auth/login',
      '/auth/registro',
      '/auth/confirmar',
      '/auth/reenviar-confirmacion',
      '/auth/olvide-password',
      '/auth/restablecer-password',
      '/auth/google',
    ]

    for (const ruta of rutasSinAuth) {
      it(`NO agrega Authorization a POST ${ruta} aunque haya token en sessionStorage`, () => {
        http.post(ruta, {}).subscribe()
        const req = httpMock.expectOne(ruta)
        expect(req.request.headers.has('Authorization')).toBeFalse()
      })

      it(`NO agrega Authorization a GET ${ruta} aunque haya token en sessionStorage`, () => {
        http.get(ruta).subscribe()
        const req = httpMock.expectOne(ruta)
        expect(req.request.headers.has('Authorization')).toBeFalse()
      })
    }
  })
})
