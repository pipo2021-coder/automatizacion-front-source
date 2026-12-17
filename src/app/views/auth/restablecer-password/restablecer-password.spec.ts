import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { RestablecerPassword } from './restablecer-password'

describe('RestablecerPassword', () => {
  let fixture: ComponentFixture<RestablecerPassword>
  let component: RestablecerPassword
  let httpMock: HttpTestingController

  function setup(token: string | null) {
    TestBed.configureTestingModule({
      imports: [RestablecerPassword],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(token ? { token } : {}) } },
        },
      ],
    })
    fixture = TestBed.createComponent(RestablecerPassword)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
  }

  afterEach(() => httpMock.verify())

  it('sin token en la URL, muestra el estado de error directo, sin mostrar el form', () => {
    setup(null)
    fixture.detectChanges()

    expect(component.estado()).toBe('error')
    expect(fixture.nativeElement.querySelector('form')).toBeNull()
  })

  it('con token, muestra el form; password corta no llama al backend', () => {
    setup('tok-123')
    fixture.detectChanges()
    expect(component.estado()).toBe('form')

    component.password = '1234567'
    component.confirmarPassword = '1234567'
    component.onSubmit()

    expect(component.errorCliente()).toBe('La contraseña debe tener al menos 8 caracteres.')
    httpMock.expectNone(`${environment.apiUrl}/auth/restablecer-password`)
  })

  it('con token y password válida, pide POST /auth/restablecer-password; 200 → estado "listo"', () => {
    setup('tok-123')
    fixture.detectChanges()

    component.password = 'nuevaPassword123'
    component.confirmarPassword = 'nuevaPassword123'
    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/restablecer-password`)
    expect(req.request.body).toEqual({ token: 'tok-123', password: 'nuevaPassword123' })
    req.flush({ mensaje: 'ok' })
    fixture.detectChanges()

    expect(component.estado()).toBe('listo')
  })

  it('400 al enviar (token venció mientras el usuario completaba el form) → estado "error"', () => {
    setup('tok-123')
    fixture.detectChanges()

    component.password = 'nuevaPassword123'
    component.confirmarPassword = 'nuevaPassword123'
    component.onSubmit()

    httpMock.expectOne(`${environment.apiUrl}/auth/restablecer-password`).flush({ message: 'expirado' }, { status: 400, statusText: 'Bad Request' })
    fixture.detectChanges()

    expect(component.estado()).toBe('error')
  })
})
