import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { provideRouter, Router } from '@angular/router'
import { NEVER } from 'rxjs'
import { environment } from '@/environments/environment'
import { GoogleAuthService } from '@core/services/google-auth.service'
import { Registro } from './registro'

describe('Registro', () => {
  let fixture: ComponentFixture<Registro>
  let component: Registro
  let httpMock: HttpTestingController

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Registro],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GoogleAuthService, useValue: { renderButton: () => NEVER } },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(Registro)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    fixture.detectChanges()
  })

  afterEach(() => httpMock.verify())

  it('rechaza password menor a 8 caracteres sin llamar al backend', () => {
    component.email = 'nueva@ejemplo.com'
    component.password = '1234567'
    component.confirmarPassword = '1234567'

    component.onSubmit()

    expect(component.errorCliente()).toBe('La contraseña debe tener al menos 8 caracteres.')
    httpMock.expectNone(`${environment.apiUrl}/auth/registro`)
  })

  it('rechaza si confirmar contraseña no coincide, sin llamar al backend', () => {
    component.email = 'nueva@ejemplo.com'
    component.password = 'password123'
    component.confirmarPassword = 'otraPassword123'

    component.onSubmit()

    expect(component.errorCliente()).toBe('Las contraseñas no coinciden.')
    httpMock.expectNone(`${environment.apiUrl}/auth/registro`)
  })

  it('en éxito (201), muestra el mensaje del backend y deshabilita el form', () => {
    component.email = 'nueva@ejemplo.com'
    component.password = 'password123'
    component.confirmarPassword = 'password123'

    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/registro`)
    req.flush({ mensaje: 'Si el correo está registrado, vas a recibir un mail de confirmación en breve.' })
    fixture.detectChanges()

    expect(component.mensajeExito()).toContain('Si el correo está registrado')
    expect(component.formDeshabilitado()).toBeTrue()
    expect(fixture.nativeElement.textContent).toContain('Si el correo está registrado')
  })

  it('en 409 (email ya existe confirmado), muestra el error y deja el form editable', () => {
    component.email = 'existente@ejemplo.com'
    component.password = 'password123'
    component.confirmarPassword = 'password123'

    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/registro`)
    req.flush({ message: 'Ya existe una cuenta con este email' }, { status: 409, statusText: 'Conflict' })
    fixture.detectChanges()

    expect(component.errorCliente()).toBe('Ya existe una cuenta con este email.')
    expect(component.formDeshabilitado()).toBeFalse()
  })

  it('en 400, muestra un error genérico de validación', () => {
    component.email = 'nueva@ejemplo.com'
    component.password = 'password123'
    component.confirmarPassword = 'password123'

    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/registro`)
    req.flush({ message: 'bad request' }, { status: 400, statusText: 'Bad Request' })
    fixture.detectChanges()

    expect(component.errorCliente()).toBe('Revisa los datos ingresados e inténtalo de nuevo.')
  })

  it('onGoogleCredential: en éxito navega al dashboard', () => {
    const router = TestBed.inject(Router)
    spyOn(router, 'navigate')

    component.onGoogleCredential('id-token-de-google')

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/google`)
    expect(req.request.body).toEqual({ idToken: 'id-token-de-google' })
    req.flush({ accessToken: 'jwt-real' })

    expect(router.navigate).toHaveBeenCalledWith([''])
  })

  it('onGoogleCredential: en 403 muestra el mensaje real del backend en errorGoogle', () => {
    component.onGoogleCredential('id-token-de-google')

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/google`)
    req.flush({ message: 'Tu cuenta todavía no fue aprobada por un administrador.' }, { status: 403, statusText: 'Forbidden' })

    expect(component.errorGoogle()).toBe('Tu cuenta todavía no fue aprobada por un administrador.')
  })

  it('onGoogleCredential: en error genérico muestra el mensaje por defecto en errorGoogle', () => {
    component.onGoogleCredential('id-token-de-google')

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/google`)
    req.flush({}, { status: 401, statusText: 'Unauthorized' })

    expect(component.errorGoogle()).toBe('No se pudo iniciar sesión con Google, prueba de nuevo.')
  })
})
