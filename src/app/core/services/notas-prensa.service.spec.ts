import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { DestinoWordpress, NotaPrensa } from '@/app/types'
import { NotasPrensaService } from './notas-prensa.service'

describe('NotasPrensaService', () => {
  let service: NotasPrensaService
  let httpMock: HttpTestingController

  const nota = (overrides: Partial<NotaPrensa> = {}): NotaPrensa => ({
    _id: 'n1',
    usuario_id: 'u1',
    titulo: 'Título de prueba',
    cuerpo: 'Cuerpo de prueba',
    imagen_path: 'imagenes/n1.jpg',
    categoria_slug: 'politica',
    paginas_ids: ['p1', 'p2'],
    estado_general: 'procesando',
    createdAt: '2026-07-22T00:00:00.000Z',
    updatedAt: '2026-07-22T00:00:00.000Z',
    ...overrides,
  })

  const destino = (overrides: Partial<DestinoWordpress> = {}): DestinoWordpress => ({
    _id: 'd1',
    nota_id: 'n1',
    pagina_id: 'p1',
    estado: 'pendiente',
    intentos: 0,
    createdAt: '2026-07-22T00:00:00.000Z',
    updatedAt: '2026-07-22T00:00:00.000Z',
    ...overrides,
  })

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(NotasPrensaService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('crear() hace POST multipart a /notas-prensa con el payload armado', () => {
    const imagen = new File(['contenido'], 'foto.jpg', { type: 'image/jpeg' })

    service.crear('Título', 'Cuerpo\n\nsegundo párrafo', 'politica', ['p1', 'p2'], [imagen]).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    expect(req.request.method).toBe('POST')

    const body = req.request.body as FormData
    expect(body.get('titulo')).toBe('Título')
    expect(body.get('cuerpo')).toBe('Cuerpo\n\nsegundo párrafo')
    expect(body.get('categoria_slug')).toBe('politica')
    expect(body.get('paginas_ids')).toBe(JSON.stringify(['p1', 'p2']))
    expect(body.get('imagenes')).toBe(imagen)

    req.flush(nota())
  })

  it('crear() no manda extracto cuando no se pasa, y lo manda cuando sí', () => {
    const imagen = new File(['contenido'], 'foto.jpg', { type: 'image/jpeg' })

    service.crear('Título', 'Cuerpo', 'politica', ['p1'], [imagen]).subscribe()
    const reqSinExtracto = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    expect((reqSinExtracto.request.body as FormData).has('extracto')).toBe(false)
    reqSinExtracto.flush(nota())

    service.crear('Título', 'Cuerpo', 'politica', ['p1'], [imagen], 'Bajada corta').subscribe()
    const reqConExtracto = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    expect((reqConExtracto.request.body as FormData).get('extracto')).toBe('Bajada corta')
    reqConExtracto.flush(nota({ extracto: 'Bajada corta' }))
  })

  it('listar() hace GET a /notas-prensa', () => {
    service.listar().subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    expect(req.request.method).toBe('GET')
    req.flush([nota()])
  })

  it('obtener() hace GET a /notas-prensa/:id y devuelve nota + destinos', () => {
    let recibido: { nota: NotaPrensa; destinos: DestinoWordpress[] } | undefined
    service.obtener('n1').subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`)
    expect(req.request.method).toBe('GET')
    req.flush({ nota: nota(), destinos: [destino()] })

    expect(recibido).toEqual({ nota: nota(), destinos: [destino()] })
  })

  it('actualizar() hace PATCH multipart a /notas-prensa/:id con solo los campos presentes', () => {
    service.actualizar('n1', { titulo: 'Nuevo título' }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`)
    expect(req.request.method).toBe('PATCH')

    const body = req.request.body as FormData
    expect(body.get('titulo')).toBe('Nuevo título')
    expect(body.has('cuerpo')).toBe(false)
    expect(body.has('categoria_slug')).toBe(false)
    expect(body.has('imagenes')).toBe(false)

    req.flush(nota({ titulo: 'Nuevo título' }))
  })

  it('actualizar() incluye las imágenes en el FormData cuando se proporcionan', () => {
    const imagen = new File(['contenido'], 'nueva.jpg', { type: 'image/jpeg' })

    service.actualizar('n1', { cuerpo: 'texto nuevo', imagenes: [imagen] }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`)
    const body = req.request.body as FormData
    expect(body.get('cuerpo')).toBe('texto nuevo')
    expect(body.get('imagenes')).toBe(imagen)
    expect(body.has('titulo')).toBe(false)

    req.flush(nota({ cuerpo: 'texto nuevo' }))
  })

  it('actualizar() incluye extracto en el FormData cuando se proporciona', () => {
    service.actualizar('n1', { extracto: 'Nueva bajada' }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`)
    const body = req.request.body as FormData
    expect(body.get('extracto')).toBe('Nueva bajada')
    expect(body.has('titulo')).toBe(false)

    req.flush(nota({ extracto: 'Nueva bajada' }))
  })

  it('actualizar() propaga el error 409 tal cual (destino publicando)', () => {
    let errorRecibido: unknown
    service.actualizar('n1', { titulo: 'x' }).subscribe({
      error: (err) => (errorRecibido = err),
    })

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`)
    req.flush({ message: 'Hay un destino publicando' }, { status: 409, statusText: 'Conflict' })

    expect((errorRecibido as { status: number }).status).toBe(409)
  })

  it('eliminar() hace DELETE a /notas-prensa/:id', () => {
    let recibido: { resultadosPorPagina: Array<{ paginaId: string; borrado: boolean; error?: string }> } | undefined
    service.eliminar('n1').subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`)
    expect(req.request.method).toBe('DELETE')
    req.flush({ resultadosPorPagina: [{ paginaId: 'p1', borrado: true }] })

    expect(recibido).toEqual({ resultadosPorPagina: [{ paginaId: 'p1', borrado: true }] })
  })

  it('despublicar() hace DELETE al destino y devuelve el destino actualizado', () => {
    let recibido: DestinoWordpress | undefined
    service.despublicar('n1', 'd1').subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1/destinos/d1`)
    expect(req.request.method).toBe('DELETE')
    req.flush(destino({ estado: 'despublicado' }))

    expect(recibido?.estado).toBe('despublicado')
  })

  it('despublicar() propaga el 502 (WordPress falló al borrar, el post sigue publicado)', () => {
    let errorRecibido: unknown
    service.despublicar('n1', 'd1').subscribe({ error: (err) => (errorRecibido = err) })

    httpMock
      .expectOne(`${environment.apiUrl}/notas-prensa/n1/destinos/d1`)
      .flush({ message: 'WordPress rechazó el borrado' }, { status: 502, statusText: 'Bad Gateway' })

    expect((errorRecibido as { status: number }).status).toBe(502)
  })

  it('reintentar() hace POST a /notas-prensa/:notaId/destinos/:destinoId/reintentar', () => {
    service.reintentar('n1', 'd1').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1/destinos/d1/reintentar`)
    expect(req.request.method).toBe('POST')
    req.flush(destino({ estado: 'pendiente' }))
  })


  // El DTO del backend valida con whitelist: si el nombre no es exactamente
  // `destacar_portada`, el campo se descarta en silencio y la nota nunca
  // queda marcada (pasó con `va_en_portada`).
  it('crear() manda destacar_portada con ese nombre exacto', () => {
    service.crear('T', 'C', 'politica', ['p1'], [], undefined, true).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    const body = req.request.body as FormData
    expect(body.get('destacar_portada')).toBe('true')
    req.flush({})
  })

  it('crear() sin marcar portada no manda el campo', () => {
    service.crear('T', 'C', 'politica', ['p1'], []).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    const body = req.request.body as FormData
    expect(body.get('destacar_portada')).toBeNull()
    req.flush({})
  })

  // Mismo riesgo de whitelist: el nombre exacto es `posicion_portada`.
  it('crear() manda posicion_portada con ese nombre exacto, junto a la ventana', () => {
    const ventana = { inicio: '2026-09-25T18:00:00-04:00', fin: '2026-09-25T21:00:00-04:00' }
    service.crear('T', 'C', 'politica', ['p1'], [], undefined, true, ventana, 2).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    const body = req.request.body as FormData
    expect(body.get('posicion_portada')).toBe('2')
    expect(body.get('programar_inicio')).toBe(ventana.inicio)
    req.flush({})
  })


  it('actualizar() manda destacar_portada:false tal cual, no lo omite', () => {
    service.actualizar('n1', { destacar_portada: false }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`)
    const body = req.request.body as FormData
    expect(body.get('destacar_portada')).toBe('false')
    req.flush({})
  })

  it('crear() con ventana manda programar_inicio y programar_fin', () => {
    const ventana = { inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' }
    service.crear('T', 'C', 'politica', ['p1'], [], undefined, undefined, ventana).subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    const body = req.request.body as FormData
    expect(body.get('programar_inicio')).toBe(ventana.inicio)
    expect(body.get('programar_fin')).toBe(ventana.fin)
    req.flush({})
  })

  it('crear() sin ventana no manda ninguno de los dos', () => {
    service.crear('T', 'C', 'politica', ['p1'], []).subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    const body = req.request.body as FormData
    expect(body.has('programar_inicio')).toBeFalse()
    expect(body.has('programar_fin')).toBeFalse()
    req.flush({})
  })

  it('programar() POST /notas-prensa/:id/programar', () => {
    const ventana = { inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' }
    service.programar('n1', ventana).subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1/programar`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual(ventana)
    req.flush([])
  })

  it('cancelarProgramacion() DELETE /notas-prensa/:id/programacion', () => {
    service.cancelarProgramacion('n1').subscribe()
    expect(httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1/programacion`).request.method).toBe('DELETE')
  })

  it('publicarAhora() POST /notas-prensa/:id/destinos/:did/publicar-ahora', () => {
    service.publicarAhora('n1', 'd1').subscribe()
    expect(httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1/destinos/d1/publicar-ahora`).request.method).toBe('POST')
  })
})
