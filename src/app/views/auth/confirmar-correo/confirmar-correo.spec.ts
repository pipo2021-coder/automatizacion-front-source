import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { ConfirmarCorreo } from './confirmar-correo'

describe('ConfirmarCorreo', () => {
  let fixture: ComponentFixture<ConfirmarCorreo>
  let component: ConfirmarCorreo
  let httpMock: HttpTestingController

  function setup(token: string | null) {
    TestBed.configureTestingModule({
      imports: [ConfirmarCorreo],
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
    fixture = TestBed.createComponent(ConfirmarCorreo)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
  }

  afterEach(() => httpMock.verify())

  it('sin token en la URL, muestra el estado de error directo, sin llamar al backend', () => {
    setup(null)
    fixture.detectChanges()

    expect(component.estado()).toBe('error')
    httpMock.expectNone(`${environment.apiUrl}/auth/confirmar`)
  })

  it('con token, arranca en estado "cargando" y dispara POST /auth/confirmar solo', () => {
    setup('tok-123')
    fixture.detectChanges()

    expect(component.estado()).toBe('cargando')
    const req = httpMock.expectOne(`${environment.apiUrl}/auth/confirmar`)
    expect(req.request.body).toEqual({ token: 'tok-123' })
  })

  it('200 → estado "confirmado"', () => {
    setup('tok-123')
    fixture.detectChanges()

    httpMock.expectOne(`${environment.apiUrl}/auth/confirmar`).flush({ mensaje: 'ok' })
    fixture.detectChanges()

    expect(component.estado()).toBe('confirmado')
    expect(fixture.nativeElement.textContent).toContain('esperando aprobación')
  })

  it('400 → estado "error"', () => {
    setup('tok-vencido')
    fixture.detectChanges()

    httpMock.expectOne(`${environment.apiUrl}/auth/confirmar`).flush({ message: 'expirado' }, { status: 400, statusText: 'Bad Request' })
    fixture.detectChanges()

    expect(component.estado()).toBe('error')
  })

  it('reenviar confirmación: pide el email, llama a reenviarConfirmacion y muestra el mensaje de éxito', () => {
    setup(null)
    fixture.detectChanges()

    component.emailReenvio = 'vos@ejemplo.com'
    component.onReenviar()

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/reenviar-confirmacion`)
    expect(req.request.body).toEqual({ email: 'vos@ejemplo.com' })
    req.flush({ mensaje: 'Si el correo está registrado, vas a recibir un mail de confirmación en breve.' })
    fixture.detectChanges()

    expect(component.mensajeReenvio()).toContain('Si el correo está registrado')
  })

  it('reenviar confirmación: si falla, muestra el error SIN pisar el form (no lo pinta como éxito ni lo esconde)', () => {
    setup(null)
    fixture.detectChanges()

    component.mostrarFormReenvio()
    component.emailReenvio = 'vos@ejemplo.com'
    component.onReenviar()

    httpMock.expectOne(`${environment.apiUrl}/auth/reenviar-confirmacion`).flush({ message: 'falló' }, { status: 500, statusText: 'Internal Server Error' })
    fixture.detectChanges()

    expect(component.errorReenvio()).toBe('No se pudo reenviar. Inténtalo de nuevo.')
    expect(component.mensajeReenvio()).toBe('')
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull()
    expect(fixture.nativeElement.querySelector('.alert-success')).toBeNull()
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('No se pudo reenviar')
  })
})
