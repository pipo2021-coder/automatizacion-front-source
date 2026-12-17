import { TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { environment } from '@/environments/environment'
import { Destino, ProgresoPublicacionesEvent } from '@/app/types'
import { DestinosService } from './destinos.service'

describe('DestinosService', () => {
  let service: DestinosService
  let httpMock: HttpTestingController

  const destino = (overrides: Partial<Destino> = {}): Destino => ({
    _id: 'd1',
    render_id: 'r1',
    pagina_id: 'p1',
    plataforma: 'facebook',
    estado: 'borrador',
    incluido: true,
    tipo_publicacion: 'post',
    intentos: 0,
    caption: 'hola',
    hashtags: ['#a'],
    ...overrides,
  })

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(DestinosService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('preparar() hace POST a /trabajos/:id/destinos/preparar', () => {
    service.preparar('t1').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/preparar`)
    expect(req.request.method).toBe('POST')
    req.flush([destino()])
  })

  it('listar() hace GET a /trabajos/:id/destinos', () => {
    service.listar('t1').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos`)
    expect(req.request.method).toBe('GET')
    req.flush([destino()])
  })

  it('actualizar() hace PATCH a /trabajos/:id/destinos/:destinoId con solo los campos mandados', () => {
    service.actualizar('t1', 'd1', { incluido: false }).subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/d1`)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual({ incluido: false })
    req.flush(destino({ incluido: false }))
  })

  it('publicarDestino() hace POST a /trabajos/:id/destinos/:destinoId/publicar', () => {
    service.publicarDestino('t1', 'd1').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/d1/publicar`)
    expect(req.request.method).toBe('POST')
    req.flush(destino({ estado: 'pendiente' }))
  })

  it('publicarRender() hace POST a /trabajos/:id/renders/:renderId/publicar', () => {
    service.publicarRender('t1', 'r1').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/renders/r1/publicar`)
    expect(req.request.method).toBe('POST')
    req.flush([destino()])
  })

  it('publicarTodo() hace POST a /trabajos/:id/publicar sin body', () => {
    service.publicarTodo('t1').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/publicar`)
    expect(req.request.method).toBe('POST')
    req.flush([destino()])
  })

  it('reintentar() hace POST a /trabajos/:id/destinos/:destinoId/reintentar', () => {
    service.reintentar('t1', 'd1').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/d1/reintentar`)
    expect(req.request.method).toBe('POST')
    req.flush(destino({ estado: 'borrador' }))
  })

  it('eliminarPublicacion() hace DELETE a /trabajos/:id/destinos/:destinoId/publicacion', () => {
    service.eliminarPublicacion('t1', 'd1').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/d1/publicacion`)
    expect(req.request.method).toBe('DELETE')
    req.flush(destino({ estado: 'borrador' }))
  })

  it('generarCaptionMasivo() hace PATCH sin tono en el body cuando no se proporciona', () => {
    service.generarCaptionMasivo('t1', 'caption', ['#a']).subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/caption-masivo`)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual({ caption: 'caption', hashtags: ['#a'] })
    req.flush([destino()])
  })

  it('generarCaptionMasivo() incluye tono en el body cuando se proporciona', () => {
    service.generarCaptionMasivo('t1', 'caption', ['#a'], 'serio').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/caption-masivo`)
    expect(req.request.body).toEqual({ caption: 'caption', hashtags: ['#a'], tono: 'serio' })
    req.flush([destino()])
  })

  it('enProgreso() hace GET a /destinos/en-progreso', () => {
    let recibido: ProgresoPublicacionesEvent[] | undefined
    service.enProgreso().subscribe((v) => (recibido = v))

    const req = httpMock.expectOne(`${environment.apiUrl}/destinos/en-progreso`)
    expect(req.request.method).toBe('GET')
    req.flush([{ trabajoId: 't1', contexto: 'Nota de prensa', publicando: 2 }])

    expect(recibido).toEqual([{ trabajoId: 't1', contexto: 'Nota de prensa', publicando: 2 }])
  })

  describe('Programación (Task 4)', () => {
    const ventana = { inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' }

    it('programarTodo() POST /trabajos/:id/programar con { inicio, fin }', () => {
      service.programarTodo('t1', ventana).subscribe()
      const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/programar`)
      expect(req.request.method).toBe('POST')
      expect(req.request.body).toEqual(ventana)
      req.flush([destino({ estado: 'programado', programado_para: '2026-09-23T22:10:00Z' })])
    })

    it('programarRender() POST /trabajos/:id/renders/:rid/programar', () => {
      service.programarRender('t1', 'r1', ventana).subscribe()
      const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/renders/r1/programar`)
      expect(req.request.method).toBe('POST')
      expect(req.request.body).toEqual(ventana)
      req.flush([])
    })

    it('programarDestino() POST .../destinos/:did/programar con { fecha }', () => {
      service.programarDestino('t1', 'd1', '2026-09-23T18:00:00-04:00').subscribe()
      const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/d1/programar`)
      expect(req.request.method).toBe('POST')
      expect(req.request.body).toEqual({ fecha: '2026-09-23T18:00:00-04:00' })
      req.flush(destino({ estado: 'programado' }))
    })

    it('cancelarProgramacion() DELETE .../destinos/:did/programacion', () => {
      service.cancelarProgramacion('t1', 'd1').subscribe()
      const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/d1/programacion`)
      expect(req.request.method).toBe('DELETE')
      req.flush(destino())
    })

    it('cancelarProgramacionTrabajo() DELETE /trabajos/:id/programacion', () => {
      service.cancelarProgramacionTrabajo('t1').subscribe()
      const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/programacion`)
      expect(req.request.method).toBe('DELETE')
      req.flush([])
    })
  })
})
