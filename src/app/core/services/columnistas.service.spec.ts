import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { Columnista } from '@/app/types'
import { ColumnistasService } from './columnistas.service'

describe('ColumnistasService', () => {
  let service: ColumnistasService
  let httpMock: HttpTestingController

  const columnista = (overrides: Partial<Columnista> = {}): Columnista => ({
    _id: 'c1',
    nombre: 'Ana Pérez',
    cargo: 'Analista política',
    activo: true,
    createdAt: '2026-08-14T00:00:00.000Z',
    updatedAt: '2026-08-14T00:00:00.000Z',
    ...overrides,
  })

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(ColumnistasService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('listar() hace GET a /columnistas', () => {
    let recibidos: Columnista[] = []
    service.listar().subscribe((r) => (recibidos = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/columnistas`)
    expect(req.request.method).toBe('GET')
    req.flush([columnista()])

    expect(recibidos.length).toBe(1)
    expect(recibidos[0].nombre).toBe('Ana Pérez')
  })

  it('crear() manda multipart con solo los campos presentes', () => {
    const foto = new File(['bytes'], 'ana.jpg', { type: 'image/jpeg' })

    service.crear({ nombre: 'Ana Pérez', cargo: 'Analista política', foto }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnistas`)
    expect(req.request.method).toBe('POST')

    const body = req.request.body as FormData
    expect(body.get('nombre')).toBe('Ana Pérez')
    expect(body.get('cargo')).toBe('Analista política')
    expect(body.get('foto')).toBe(foto)
    // `bio` no se mandó: no debe viajar vacío.
    expect(body.has('bio')).toBe(false)

    req.flush(columnista())
  })

  it('actualizar() hace PATCH y omite los campos ausentes', () => {
    service.actualizar('c1', { cargo: 'Columnista invitada' }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnistas/c1`)
    expect(req.request.method).toBe('PATCH')

    const body = req.request.body as FormData
    expect(body.get('cargo')).toBe('Columnista invitada')
    expect(body.has('nombre')).toBe(false)
    expect(body.has('foto')).toBe(false)

    req.flush(columnista({ cargo: 'Columnista invitada' }))
  })

  it('actualizar() manda `activo` como string cuando se reactiva', () => {
    service.actualizar('c1', { activo: true }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnistas/c1`)
    expect((req.request.body as FormData).get('activo')).toBe('true')

    req.flush(columnista())
  })

  it('darDeBaja() hace DELETE y devuelve el columnista inactivo', () => {
    let recibido: Columnista | undefined
    service.darDeBaja('c1').subscribe((r) => (recibido = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/columnistas/c1`)
    expect(req.request.method).toBe('DELETE')
    req.flush(columnista({ activo: false }))

    expect(recibido?.activo).toBe(false)
  })

  it('foto() pide el binario como blob', () => {
    service.foto('c1').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnistas/c1/foto`)
    expect(req.request.method).toBe('GET')
    expect(req.request.responseType).toBe('blob')

    req.flush(new Blob(['bytes']))
  })

  it('propaga el 409 de nombre repetido tal cual', () => {
    let status = 0
    service.crear({ nombre: 'Jose Nuflo' }).subscribe({ error: (e) => (status = e.status) })

    httpMock
      .expectOne(`${environment.apiUrl}/columnistas`)
      .flush({ message: 'Ya existe un columnista con un nombre equivalente' }, { status: 409, statusText: 'Conflict' })

    expect(status).toBe(409)
  })
})
