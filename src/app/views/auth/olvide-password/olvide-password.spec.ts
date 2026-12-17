import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { OlvidePassword } from './olvide-password'

describe('OlvidePassword', () => {
  let fixture: ComponentFixture<OlvidePassword>
  let component: OlvidePassword
  let httpMock: HttpTestingController

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OlvidePassword],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents()

    fixture = TestBed.createComponent(OlvidePassword)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    fixture.detectChanges()
  })

  afterEach(() => httpMock.verify())

  it('al enviar, pide POST /auth/olvide-password con el email', () => {
    component.email = 'vos@ejemplo.com'
    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/olvide-password`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({ email: 'vos@ejemplo.com' })
    req.flush({ mensaje: 'Si el correo está registrado, vas a recibir un mail para recuperar tu contraseña en breve.' })
    fixture.detectChanges()

    expect(component.mensajeExito()).toContain('Si el correo está registrado')
    expect(component.formDeshabilitado()).toBeTrue()
  })

  it('en 400 (email mal formado), muestra un error de validación sin filtrar existencia', () => {
    component.email = 'no-es-un-email'
    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/olvide-password`)
    req.flush({ message: 'bad request' }, { status: 400, statusText: 'Bad Request' })
    fixture.detectChanges()

    expect(component.errorCliente()).toBe('Revisa el email ingresado e inténtalo de nuevo.')
    expect(component.formDeshabilitado()).toBeFalse()
  })
})
