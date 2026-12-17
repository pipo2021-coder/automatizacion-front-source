import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { UsuarioPublico } from '@/app/types'
import { AuthService } from '@core/services/auth.service'
import { UsuariosListado } from './usuarios-listado'

describe('UsuariosListado', () => {
  let fixture: ComponentFixture<UsuariosListado>
  let component: UsuariosListado
  let httpMock: HttpTestingController

  const usuario = (overrides: Partial<UsuarioPublico> = {}): UsuarioPublico => ({
    id: 'u1',
    email: 'vos@ejemplo.com',
    rol: 'regular',
    email_confirmado: true,
    aprobado: false,
    activo: true,
    createdAt: '2026-07-01T00:00:00.000Z',
    ...overrides,
  })

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UsuariosListado],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getUser: () => ({ sub: 'admin-1', email: 'admin@ejemplo.com', rol: 'admin' }) } },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(UsuariosListado)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    fixture.detectChanges()
  })

  afterEach(() => httpMock.verify())

  function flushListado(usuarios: UsuarioPublico[] = [usuario()]) {
    httpMock.expectOne(`${environment.apiUrl}/usuarios`).flush(usuarios)
    fixture.detectChanges()
  }

  it('al cargar, pide GET /usuarios y guarda el resultado', () => {
    flushListado([usuario({ id: 'u1' }), usuario({ id: 'u2', email: 'otro@ejemplo.com' })])
    expect(component.usuarios().length).toBe(2)
  })

  it('en 403 al cargar, muestra el mensaje de permiso', () => {
    httpMock.expectOne(`${environment.apiUrl}/usuarios`).flush({ message: 'no' }, { status: 403, statusText: 'Forbidden' })
    fixture.detectChanges()
    expect(component.error()).toBe('No tienes permiso para ver esta sección.')
  })

  it('puedeAprobar() es true solo si !aprobado && email_confirmado', () => {
    flushListado()
    expect(component.puedeAprobar(usuario({ aprobado: false, email_confirmado: true }))).toBeTrue()
    expect(component.puedeAprobar(usuario({ aprobado: false, email_confirmado: false }))).toBeFalse()
    expect(component.puedeAprobar(usuario({ aprobado: true, email_confirmado: true }))).toBeFalse()
  })

  it('puedeRechazar() es true solo si !aprobado && activo', () => {
    flushListado()
    expect(component.puedeRechazar(usuario({ aprobado: false, activo: true }))).toBeTrue()
    expect(component.puedeRechazar(usuario({ aprobado: false, activo: false }))).toBeFalse()
    expect(component.puedeRechazar(usuario({ aprobado: true, activo: true }))).toBeFalse()
  })

  it('esFilaPropia() compara contra el sub del JWT logueado', () => {
    flushListado()
    expect(component.esFilaPropia(usuario({ id: 'admin-1' }))).toBeTrue()
    expect(component.esFilaPropia(usuario({ id: 'otro-id' }))).toBeFalse()
  })

  it('aprobar() llama PATCH .../aprobar y reemplaza la fila con la respuesta', () => {
    flushListado([usuario({ id: 'u1', aprobado: false })])

    component.aprobar(component.usuarios()[0])
    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/aprobar`)
    req.flush(usuario({ id: 'u1', aprobado: true }))

    expect(component.usuarios()[0].aprobado).toBeTrue()
  })

  it('toggleActivo() llama PATCH .../estado con el valor pedido y reemplaza la fila', () => {
    flushListado([usuario({ id: 'u1', aprobado: true, activo: true })])

    component.toggleActivo(component.usuarios()[0], false)
    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/estado`)
    expect(req.request.body).toEqual({ activo: false })
    req.flush(usuario({ id: 'u1', aprobado: true, activo: false }))

    expect(component.usuarios()[0].activo).toBeFalse()
  })

  it('si una acción falla, muestra accionError sin romper el resto de la tabla', () => {
    flushListado([usuario({ id: 'u1' }), usuario({ id: 'u2' })])

    component.aprobar(component.usuarios()[0])
    httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/aprobar`).flush({ message: 'no' }, { status: 404, statusText: 'Not Found' })

    // Al fallar se relee el listado: la aprobación pudo haber entrado y
    // haber fallado solo el PATCH de permisos, así que no se adivina.
    flushListado([usuario({ id: 'u1' }), usuario({ id: 'u2' })])

    expect(component.accionError()).toBe('No se pudo aprobar. Intenta de nuevo.')
    expect(component.usuarios().length).toBe(2)
  })

  it('aprobar sin permisos elegidos hace solo el PATCH de aprobación', () => {
    flushListado([usuario({ id: 'u1', aprobado: false, email_confirmado: true })])

    component.aprobar(component.usuarios()[0])

    httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/aprobar`).flush(usuario({ id: 'u1', aprobado: true }))
    httpMock.expectNone(`${environment.apiUrl}/usuarios/u1/permisos`)
  })

  it('aprobar con permisos elegidos encadena aprobar + permisos', () => {
    flushListado([usuario({ id: 'u1', aprobado: false, email_confirmado: true })])

    component.togglePermisoAlAprobar('u1', 'render', true)
    component.togglePermisoAlAprobar('u1', 'prensa', true)
    component.aprobar(component.usuarios()[0])

    httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/aprobar`).flush(usuario({ id: 'u1', aprobado: true }))

    const permisosReq = httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/permisos`)
    expect(permisosReq.request.method).toBe('PATCH')
    expect(permisosReq.request.body).toEqual({ permisos: ['render', 'prensa'] })
    permisosReq.flush(usuario({ id: 'u1', aprobado: true, permisos: ['render', 'prensa'] }))

    expect(component.usuarios()[0].permisos).toEqual(['render', 'prensa'])
  })

  it('togglePermiso manda el array COMPLETO resultante, no solo el permiso tocado', () => {
    flushListado([usuario({ id: 'u1', permisos: ['render'] })])

    component.togglePermiso(component.usuarios()[0], 'prensa', true)

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/permisos`)
    expect(req.request.body).toEqual({ permisos: ['render', 'prensa'] })
    req.flush(usuario({ id: 'u1', permisos: ['render', 'prensa'] }))
  })

  it('desmarcar un permiso lo saca del array que se manda', () => {
    flushListado([usuario({ id: 'u1', permisos: ['render', 'prensa'] })])

    component.togglePermiso(component.usuarios()[0], 'render', false)

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/permisos`)
    expect(req.request.body).toEqual({ permisos: ['prensa'] })
    req.flush(usuario({ id: 'u1', permisos: ['prensa'] }))
  })

  it('si el PATCH de permisos falla, avisa y relee la fila real', () => {
    flushListado([usuario({ id: 'u1', permisos: [] })])

    component.togglePermiso(component.usuarios()[0], 'render', true)
    httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/permisos`).flush({ message: 'no' }, { status: 400, statusText: 'Bad Request' })

    flushListado([usuario({ id: 'u1', permisos: [] })])

    expect(component.accionError()).toBe('El backend rechazó esos permisos.')
    expect(component.usuarios()[0].permisos).toEqual([])
  })
})
