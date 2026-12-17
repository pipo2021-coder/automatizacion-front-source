import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { Columna, DestinoColumna } from '@/app/types'
import { ColumnasService } from './columnas.service'

describe('ColumnasService', () => {
  let service: ColumnasService
  let httpMock: HttpTestingController

  const columna = (overrides: Partial<Columna> = {}): Columna => ({
    _id: 'k1',
    usuario_id: 'u1',
    columnista_id: 'c1',
    titulo: 'Una ley que nadie leyó',
    cuerpo_html: '<p>El texto</p>',
    paginas_ids: ['p1', 'p2'],
    createdAt: '2026-08-14T00:00:00.000Z',
    updatedAt: '2026-08-14T00:00:00.000Z',
    ...overrides,
  })

  const destino = (overrides: Partial<DestinoColumna> = {}): DestinoColumna => ({
    _id: 'd1',
    columna_id: 'k1',
    pagina_id: 'p1',
    estado: 'pendiente',
    createdAt: '2026-08-14T00:00:00.000Z',
    updatedAt: '2026-08-14T00:00:00.000Z',
    ...overrides,
  })

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(ColumnasService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('crear() manda JSON con paginas_ids como array', () => {
    service
      .crear({
        columnista_id: 'c1',
        titulo: 'Una ley que nadie leyó',
        cuerpo_html: '<p>El texto</p>',
        paginas_ids: ['p1', 'p2'],
      })
      .subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({
      columnista_id: 'c1',
      titulo: 'Una ley que nadie leyó',
      cuerpo_html: '<p>El texto</p>',
      paginas_ids: ['p1', 'p2'],
    })

    req.flush(columna())
  })

  it('crear() incluye extracto solo si se pasó', () => {
    service.crear({ columnista_id: 'c1', titulo: 'T', cuerpo_html: '<p>x</p>', paginas_ids: ['p1'], extracto: 'Bajada' }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas`)
    expect((req.request.body as Record<string, unknown>)['extracto']).toBe('Bajada')

    req.flush(columna())
  })

  it('obtener() devuelve columna y destinos', () => {
    let recibido: { columna: Columna; destinos: DestinoColumna[] } | undefined
    service.obtener('k1').subscribe((r) => (recibido = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas/k1`)
    expect(req.request.method).toBe('GET')
    req.flush({ columna: columna(), destinos: [destino()] })

    expect(recibido?.columna._id).toBe('k1')
    expect(recibido?.destinos.length).toBe(1)
  })

  it('actualizar() hace PATCH solo con los campos recibidos', () => {
    service.actualizar('k1', { titulo: 'Otro título' }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas/k1`)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual({ titulo: 'Otro título' })

    req.flush(columna({ titulo: 'Otro título' }))
  })

  it('eliminar() devuelve el resultado por página y si la columna sobrevivió', () => {
    let resultado: { columnaEliminada: boolean } | undefined
    service.eliminar('k1').subscribe((r) => (resultado = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas/k1`)
    expect(req.request.method).toBe('DELETE')
    req.flush({
      resultadosPorPagina: [
        { paginaId: 'p1', borrado: true },
        { paginaId: 'p2', borrado: false, error: 'WordPress no respondió' },
      ],
      columnaEliminada: false,
    })

    expect(resultado?.columnaEliminada).toBe(false)
  })

  it('reintentar() postea al destino y devuelve el destino en pendiente', () => {
    let recibido: DestinoColumna | undefined
    service.reintentar('k1', 'd1').subscribe((r) => (recibido = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas/k1/destinos/d1/reintentar`)
    expect(req.request.method).toBe('POST')
    req.flush(destino({ estado: 'pendiente' }))

    expect(recibido?.estado).toBe('pendiente')
  })

  it('despublicar() hace DELETE del destino', () => {
    service.despublicar('k1', 'd1').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas/k1/destinos/d1`)
    expect(req.request.method).toBe('DELETE')

    req.flush(destino({ estado: 'despublicado' }))
  })

  it('propaga el 409 de editar mientras un destino publica', () => {
    let status = 0
    service.actualizar('k1', { titulo: 'x' }).subscribe({ error: (e) => (status = e.status) })

    httpMock
      .expectOne(`${environment.apiUrl}/columnas/k1`)
      .flush({ message: 'Hay un destino publicando' }, { status: 409, statusText: 'Conflict' })

    expect(status).toBe(409)
  })

  it('crear() con ventana agrega programar_inicio/programar_fin al JSON', () => {
    const ventana = { inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' }
    const datos = { columnista_id: 'c1', titulo: 'T', cuerpo_html: '<p>x</p>', paginas_ids: ['p1'] }
    service.crear(datos, ventana).subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/columnas`)
    expect(req.request.body).toEqual({ ...datos, programar_inicio: ventana.inicio, programar_fin: ventana.fin })
    req.flush({})
  })

  it('crear() sin ventana manda los datos tal cual', () => {
    const datos = { columnista_id: 'c1', titulo: 'T', cuerpo_html: '<p>x</p>', paginas_ids: ['p1'] }
    service.crear(datos).subscribe()
    expect(httpMock.expectOne(`${environment.apiUrl}/columnas`).request.body).toEqual(datos)
  })

  it('programar() / cancelarProgramacion() / publicarAhora()', () => {
    const ventana = { inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' }
    service.programar('c9', ventana).subscribe()
    const p = httpMock.expectOne(`${environment.apiUrl}/columnas/c9/programar`)
    expect(p.request.method).toBe('POST')
    expect(p.request.body).toEqual(ventana)
    p.flush([])
    service.cancelarProgramacion('c9').subscribe()
    const c = httpMock.expectOne(`${environment.apiUrl}/columnas/c9/programacion`)
    expect(c.request.method).toBe('DELETE')
    c.flush([])
    service.publicarAhora('c9', 'd1').subscribe()
    const pub = httpMock.expectOne(`${environment.apiUrl}/columnas/c9/destinos/d1/publicar-ahora`)
    expect(pub.request.method).toBe('POST')
    pub.flush({})
  })
})
