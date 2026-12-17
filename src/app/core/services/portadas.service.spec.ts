import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { TableroDia } from '@/app/types'
import { PortadasService } from './portadas.service'

const TABLERO: TableroDia = {
  pagina_id: 'p1',
  nombre_pagina: 'Potosí Conecta',
  fecha: '2026-08-03',
  numero_edicion_siguiente: 143,
  template_slug: 'potosi-conecta',
  total_slots: 2,
  suficientes: true,
  enviada_hoy: false,
  slots: [
    { posicion: 1, origen: 'auto', candidato: null },
    { posicion: 2, origen: 'auto', candidato: null },
  ],
}

describe('PortadasService', () => {
  let service: PortadasService
  let httpMock: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(PortadasService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('tablero() hace GET a /portadas/:id/tablero', () => {
    service.tablero('p1').subscribe((resultado) => {
      expect(resultado).toEqual(TABLERO)
    })

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/tablero`)
    expect(req.request.method).toBe('GET')
    req.flush(TABLERO)
  })

  it('archivoDeEdicion() pide el binario del historial con el formato', () => {
    service.archivoDeEdicion('p1', 'e1', 'pdf').subscribe()

    const req = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/portadas/p1/historial/e1/archivo` && r.params.get('formato') === 'pdf',
    )
    expect(req.request.responseType).toBe('blob')
    req.flush(new Blob(['%PDF']))
  })

  it('patchSlot() con fijar manda posicion y nota_prensa_id', () => {
    service.patchSlot('p1', { accion: 'fijar', posicion: 3, nota_prensa_id: 'n1' }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/slots`)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual({ accion: 'fijar', posicion: 3, nota_prensa_id: 'n1' })
    req.flush(TABLERO)
  })

  it('patchSlot() con mover manda posicion_origen/destino y NO posicion', () => {
    service.patchSlot('p1', { accion: 'mover', posicion_origen: 3, posicion_destino: 7 }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/slots`)
    expect(req.request.body).toEqual({ accion: 'mover', posicion_origen: 3, posicion_destino: 7 })
    expect(req.request.body.posicion).toBeUndefined()
    req.flush(TABLERO)
  })

  it('patchSlot() con liberar manda solo la posicion', () => {
    service.patchSlot('p1', { accion: 'liberar', posicion: 3 }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/slots`)
    expect(req.request.body).toEqual({ accion: 'liberar', posicion: 3 })
    req.flush(TABLERO)
  })

  it('preview() pide el binario como blob', () => {
    service.preview('p1').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/preview`)
    expect(req.request.method).toBe('GET')
    expect(req.request.responseType).toBe('blob')
    req.flush(new Blob(['x'], { type: 'image/jpeg' }))
  })

  it('enviar() sin forzar no agrega el query param', () => {
    service.enviar('p1').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/enviar`)
    expect(req.request.method).toBe('POST')
    req.flush({ estado: 'enviada', numero_edicion: 143 })
  })

  it('enviar(forzar) agrega ?forzar=true', () => {
    service.enviar('p1', true).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/enviar?forzar=true`)
    expect(req.request.method).toBe('POST')
    req.flush({ estado: 'enviada', numero_edicion: 144 })
  })

  it('resumen() hace GET a /portadas/resumen', () => {
    service.resumen().subscribe((filas) => expect(filas.length).toBe(1))

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/resumen`)
    expect(req.request.method).toBe('GET')
    req.flush([{ pagina_id: 'p1', nombre_pagina: 'Altura Digital', template_slug: 'altura-digital', enviada_hoy: true, suficientes: true }])
  })

  it('historial() hace GET a /portadas/:id/historial', () => {
    service.historial('p1').subscribe((ediciones) => {
      expect(ediciones.length).toBe(1)
    })

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/historial`)
    expect(req.request.method).toBe('GET')
    req.flush([{ numero_edicion: 142, fecha: '2026-08-02' }])
  })

  it('candidatos() manda el texto de búsqueda como ?q=', () => {
    service.candidatos('p1', 'litio').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/candidatos?q=litio`)
    expect(req.request.method).toBe('GET')
    req.flush([])
  })

  it('candidatos() sin texto no manda el query param', () => {
    service.candidatos('p1').subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/candidatos`)
    expect(req.request.params.has('q')).toBeFalse()
    req.flush([])
  })
  it('textosDeSlot() pide los textos de UN espacio', () => {
    service.textosDeSlot('p1', 3).subscribe((textos) => {
      expect(textos.campos.length).toBe(1)
    })

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/slots/3/textos`)
    expect(req.request.method).toBe('GET')
    req.flush({
      posicion: 3,
      zona: 'central',
      nota_prensa_id: 'n1',
      titulo_nota: 'Una nota',
      campos: [{ clave: 'titulo', tipo: 'texto', valor: 'Hola', min: 10, max: 20, origen: 'automatico' }],
    })
  })

  it('editarTextosDeSlot() manda los campos en el body del PATCH', () => {
    service.editarTextosDeSlot('p1', 3, { titulo: 'Corregido a mano' }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/slots/3/textos`)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual({ campos: { titulo: 'Corregido a mano' } })
    req.flush({ posicion: 3, zona: 'central', nota_prensa_id: 'n1', titulo_nota: 'Una nota', campos: [] })
  })

  // `null` es como el backend devuelve un campo a la IA: tiene que viajar tal
  // cual, no convertirse en '' ni desaparecer del body.
  it('editarTextosDeSlot() conserva el null que restaura un campo', () => {
    service.editarTextosDeSlot('p1', 3, { titulo: null }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/p1/slots/3/textos`)
    expect(req.request.body).toEqual({ campos: { titulo: null } })
    req.flush({ posicion: 3, zona: 'central', nota_prensa_id: 'n1', titulo_nota: 'Una nota', campos: [] })
  })
})
