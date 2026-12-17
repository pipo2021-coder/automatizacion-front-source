import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { Trabajo } from '@/app/types'
import { TrabajosService } from './trabajos.service'

describe('TrabajosService', () => {
  let service: TrabajosService
  let httpMock: HttpTestingController

  const trabajo = (overrides: Partial<Trabajo> = {}): Trabajo => ({
    _id: 't1',
    usuario_id: 'u1',
    input_path: 'video.mp4',
    tipo: 'video',
    contexto: '',
    paginas_ids: ['p1'],
    estado_general: 'procesando',
    createdAt: '2026-07-13T00:00:00.000Z',
    updatedAt: '2026-07-13T00:00:00.000Z',
    modo: 'directo',
    ...overrides,
  })

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(TrabajosService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('crearTrabajoDirecto() hace POST multipart a /trabajos/directo con el payload armado', () => {
    const archivo = new File(['contenido'], 'video.mp4', { type: 'video/mp4' })

    service
      .crearTrabajoDirecto(archivo, ['p1', 'p2'], 'caption compartido', ['#a', '#b'], { p2: { caption: 'propio de p2' } })
      .subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/directo`)
    expect(req.request.method).toBe('POST')

    const body = req.request.body as FormData
    expect(body.get('archivo')).toBe(archivo)
    expect(body.get('paginasIds')).toBe(JSON.stringify(['p1', 'p2']))
    expect(body.get('captionCompartido')).toBe('caption compartido')
    expect(body.get('hashtagsCompartidos')).toBe(JSON.stringify(['#a', '#b']))
    expect(body.get('overridesPorPagina')).toBe(JSON.stringify({ p2: { caption: 'propio de p2' } }))

    req.flush(trabajo())
  })

  it('crearTrabajo() hace POST multipart a /trabajos con archivo/contexto/paginasIds', () => {
    const archivo = new File(['contenido'], 'video.mp4', { type: 'video/mp4' })

    service.crearTrabajo(archivo, 'contexto de la noticia', ['p1', 'p2']).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos`)
    expect(req.request.method).toBe('POST')

    const body = req.request.body as FormData
    expect(body.get('archivo')).toBe(archivo)
    expect(body.get('contexto')).toBe('contexto de la noticia')
    expect(body.get('paginasIds')).toBe(JSON.stringify(['p1', 'p2']))
    // Cuando modoRender no se proporciona, el campo no debe estar en FormData
    expect(body.has('modoRender')).toBe(false)

    req.flush(trabajo())
  })

  it('crearTrabajo() incluye modoRender en FormData cuando se proporciona', () => {
    const archivo = new File(['contenido'], 'video.mp4', { type: 'video/mp4' })

    service.crearTrabajo(archivo, 'contexto de la noticia', ['p1'], 'ventana').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos`)
    expect(req.request.method).toBe('POST')

    const body = req.request.body as FormData
    expect(body.get('archivo')).toBe(archivo)
    expect(body.get('contexto')).toBe('contexto de la noticia')
    expect(body.get('paginasIds')).toBe(JSON.stringify(['p1']))
    expect(body.get('modoRender')).toBe('ventana')

    req.flush(trabajo())
  })

  it('crearTrabajo() no incluye tono en FormData cuando no se proporciona (ausente = informal)', () => {
    const archivo = new File(['contenido'], 'video.mp4', { type: 'video/mp4' })

    service.crearTrabajo(archivo, 'contexto de la noticia', ['p1']).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos`)
    const body = req.request.body as FormData
    expect(body.has('tono')).toBe(false)

    req.flush(trabajo())
  })

  it('crearTrabajo() incluye tono en FormData cuando se proporciona', () => {
    const archivo = new File(['contenido'], 'video.mp4', { type: 'video/mp4' })

    service.crearTrabajo(archivo, 'contexto de la noticia', ['p1'], undefined, 'serio').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos`)
    const body = req.request.body as FormData
    expect(body.get('tono')).toBe('serio')

    req.flush(trabajo())
  })
})
