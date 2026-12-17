import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { UsuarioPublico } from '@/app/types'
import { UsuariosService } from './usuarios.service'

describe('UsuariosService', () => {
  let service: UsuariosService
  let httpMock: HttpTestingController

  const usuario = (overrides: Partial<UsuarioPublico> = {}): UsuarioPublico => ({
    id: 'u1',
    email: 'vos@ejemplo.com',
    rol: 'regular',
    email_confirmado: true,
    aprobado: false,
    activo: true,
    ...overrides,
  })

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(UsuariosService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => httpMock.verify())

  it('listar() hace GET /usuarios', () => {
    let recibido: UsuarioPublico[] | undefined
    service.listar().subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios`)
    expect(req.request.method).toBe('GET')
    req.flush([usuario()])

    expect(recibido).toEqual([usuario()])
  })

  it('aprobar() hace PATCH /usuarios/:id/aprobar sin body', () => {
    let recibido: UsuarioPublico | undefined
    service.aprobar('u1').subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/aprobar`)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual({})
    req.flush(usuario({ aprobado: true }))

    expect(recibido?.aprobado).toBeTrue()
  })

  it('cambiarEstado() hace PATCH /usuarios/:id/estado con { activo }', () => {
    let recibido: UsuarioPublico | undefined
    service.cambiarEstado('u1', false).subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/usuarios/u1/estado`)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual({ activo: false })
    req.flush(usuario({ activo: false }))

    expect(recibido?.activo).toBeFalse()
  })
})
