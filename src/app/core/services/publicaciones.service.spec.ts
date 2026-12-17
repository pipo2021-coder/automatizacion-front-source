import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { TrabajoPublicacionesResumen } from '@/app/types'
import { PublicacionesService } from './publicaciones.service'

describe('PublicacionesService', () => {
  let service: PublicacionesService
  let httpMock: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(PublicacionesService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => httpMock.verify())

  it('pide GET /trabajos/publicaciones y devuelve la respuesta tal cual', () => {
    const respuestaMock: TrabajoPublicacionesResumen[] = [
      {
        trabajo_id: 't1',
        contexto: 'Nota de prueba',
        tipo: 'video',
        createdAt: '2026-07-08T14:32:00.000Z',
        destinos_resumen: { total: 4, borrador: 0, pendiente: 0, publicando: 1, publicado: 2, error: 1 },
      },
    ]

    let resultado: TrabajoPublicacionesResumen[] | undefined
    service.listarResumen().subscribe((r) => (resultado = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/publicaciones`)
    expect(req.request.method).toBe('GET')
    req.flush(respuestaMock)

    expect(resultado).toEqual(respuestaMock)
  })
})
