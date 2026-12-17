import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { Capa, DocumentoCapas } from '@/app/types'
import { CapasService } from './capas.service'

describe('CapasService', () => {
  let service: CapasService
  let httpMock: HttpTestingController

  const capaContenido: Capa = {
    id: 'contenido',
    nombre: 'Contenido',
    visible: true,
    bloqueada: false,
    x: 0,
    y: 0,
    w: 1080,
    h: 1920,
    tipo: 'contenido',
    ajuste: 'contener',
  }

  const documento = (overrides: Partial<DocumentoCapas> = {}): DocumentoCapas => ({
    capas: [capaContenido],
    canonical_width: 1080,
    canonical_height: 1920,
    ...overrides,
  })

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(CapasService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('obtener() hace GET a /paginas/:id/linea-grafica/:formato', () => {
    let recibido: DocumentoCapas | undefined
    service.obtener('p1', 'vertical').subscribe((r) => (recibido = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/linea-grafica/vertical`)
    expect(req.request.method).toBe('GET')
    req.flush(documento())

    expect(recibido?.canonical_width).toBe(1080)
  })

  it('guardar() hace PUT con { capas } y devuelve el sello de edición', () => {
    let recibido: { capas: Capa[]; capas_editadas_en: string } | undefined
    service.guardar('p1', 'vertical', [capaContenido]).subscribe((r) => (recibido = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/linea-grafica/vertical`)
    expect(req.request.method).toBe('PUT')
    expect(req.request.body).toEqual({ capas: [capaContenido] })
    req.flush({ capas: [capaContenido], capas_editadas_en: '2026-08-31T00:00:00.000Z' })

    expect(recibido?.capas_editadas_en).toBe('2026-08-31T00:00:00.000Z')
  })

  it('copiarDesde() hace POST a .../copiar-desde/:origen sin body', () => {
    service.copiarDesde('p1', 'square', 'vertical').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/linea-grafica/square/copiar-desde/vertical`)
    expect(req.request.method).toBe('POST')
    req.flush(documento({ canonical_width: 1000, canonical_height: 1000 }))
  })

  it('medir() manda { capaId, texto } y devuelve líneas + fontSizePx', () => {
    let recibido: { lineas: string[]; fontSizePx: number } | undefined
    service.medir('p1', 'vertical', 'titulo1', 'Un titular de prueba').subscribe((r) => (recibido = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/linea-grafica/vertical/medir`)
    expect(req.request.method).toBe('POST')
    expect(req.request.body).toEqual({ capaId: 'titulo1', texto: 'Un titular de prueba' })
    req.flush({ lineas: ['Un titular', 'de prueba'], fontSizePx: 48 })

    expect(recibido?.fontSizePx).toBe(48)
  })

  it('preview() pide blob y manda el body opcional tal cual', () => {
    service.preview('p1', 'vertical', { titular: 'Hola' }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/linea-grafica/vertical/preview`)
    expect(req.request.method).toBe('POST')
    expect(req.request.responseType).toBe('blob')
    expect(req.request.body).toEqual({ titular: 'Hola' })
    req.flush(new Blob(['bytes'], { type: 'image/webp' }))
  })

  it('preview() sin argumentos manda body vacío, no undefined', () => {
    service.preview('p1', 'vertical').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/linea-grafica/vertical/preview`)
    expect(req.request.body).toEqual({})
    req.flush(new Blob(['bytes']))
  })

  it('preview() propaga el Content-Type real del blob en vez de asumir PNG', () => {
    let recibido: Blob | undefined
    service.preview('p1', 'vertical').subscribe((b) => (recibido = b))

    httpMock
      .expectOne(`${environment.apiUrl}/paginas/p1/linea-grafica/vertical/preview`)
      .flush(new Blob(['bytes'], { type: 'image/webp' }))

    // El tipo viene del Blob que devolvió el mock (equivalente al
    // Content-Type real del response) — nunca un 'image/png' fijo.
    expect(recibido?.type).toBe('image/webp')
  })

  it('subirPieza() manda multipart con el campo "pieza", no "archivo"', () => {
    const archivo = new File(['bytes'], 'logo.svg', { type: 'image/svg+xml' })
    service.subirPieza('p1', archivo).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/piezas`)
    expect(req.request.method).toBe('POST')

    const body = req.request.body as FormData
    expect(body.get('pieza')).toBe(archivo)
    // El nombre de campo equivocado ('archivo') es exactamente el bug real
    // que documenta el brief — un 400 "Debe adjuntar un archivo de pieza".
    expect(body.has('archivo')).toBe(false)

    req.flush({ id: 'pz1', archivo: 'assets/p1/pz1.svg', nombre_original: 'logo.svg', bytes: 123 })
  })

  it('listarPiezas() hace GET a /paginas/:id/piezas', () => {
    service.listarPiezas('p1').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/piezas`)
    expect(req.request.method).toBe('GET')
    req.flush([])
  })

  it('borrarPieza() hace DELETE a /paginas/:id/piezas/:piezaId', () => {
    service.borrarPieza('p1', 'pz1').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/piezas/pz1`)
    expect(req.request.method).toBe('DELETE')
    req.flush(null)
  })

  it('borrarPieza() propaga el 409 con el mensaje del formato que la usa', () => {
    let mensaje = ''
    service.borrarPieza('p1', 'pz1').subscribe({ error: (e) => (mensaje = e.error.message) })

    httpMock
      .expectOne(`${environment.apiUrl}/paginas/p1/piezas/pz1`)
      .flush({ message: 'La pieza está en uso por el formato vertical' }, { status: 409, statusText: 'Conflict' })

    expect(mensaje).toBe('La pieza está en uso por el formato vertical')
  })

  it('urlArchivoPieza() pide el binario de la pieza como blob autenticado', () => {
    let recibido: Blob | undefined
    service.urlArchivoPieza('p1', 'pz1').subscribe((b) => (recibido = b))

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas/p1/piezas/pz1/archivo`)
    expect(req.request.method).toBe('GET')
    expect(req.request.responseType).toBe('blob')
    req.flush(new Blob(['bytes'], { type: 'image/svg+xml' }))

    expect(recibido?.type).toBe('image/svg+xml')
  })
})
