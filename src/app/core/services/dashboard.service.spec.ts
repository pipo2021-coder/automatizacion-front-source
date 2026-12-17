import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { DashboardResponse } from '@/app/types'
import { DashboardService } from './dashboard.service'

describe('DashboardService', () => {
  let service: DashboardService
  let httpMock: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(DashboardService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => httpMock.verify())

  it('pide GET /dashboard y devuelve la respuesta tal cual', () => {
    const respuestaMock: DashboardResponse = {
      personal: {
        actividad: {
          trabajos_7d: 12,
          trabajos_en_curso: 1,
          renders_por_estado: { pendiente: 0, renderizando: 1, listo: 8, error: 1, aceptado: 5, descartado: 1, guardado: 2 },
          tasa_exito_7d: 88.9,
          serie_diaria: [{ fecha: '2026-07-01', trabajos: 2 }],
        },
        rendimiento: {
          tiempo_cola_promedio_ms: 1200,
          tiempo_render_promedio_ms: 4300,
          renders_en_cola_ahora: 0,
          renders_activos_ahora: 1,
        },
        publicaciones: {
          publicaciones_7d: 9,
          publicaciones_por_estado: { borrador: 1, programado: 0, pendiente: 0, publicando: 1, publicado: 6, error: 1 },
          tasa_exito_7d: 85.7,
        },
      },
    }

    let resultado: DashboardResponse | undefined
    service.obtenerDashboard().subscribe((r) => (resultado = r))

    const req = httpMock.expectOne(`${environment.apiUrl}/dashboard`)
    expect(req.request.method).toBe('GET')
    req.flush(respuestaMock)

    expect(resultado).toEqual(respuestaMock)
  })
})
