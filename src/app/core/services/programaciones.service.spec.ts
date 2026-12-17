import { TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { environment } from '@/environments/environment'
import { ProgramacionesService } from './programaciones.service'

describe('ProgramacionesService', () => {
  let service: ProgramacionesService
  let httpMock: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(ProgramacionesService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('listar() GET /programaciones con desde y hasta como query params', () => {
    service.listar('2026-09-21T00:00:00-04:00', '2026-10-05T00:00:00-04:00').subscribe()
    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/programaciones`)
    expect(req.request.method).toBe('GET')
    expect(req.request.params.get('desde')).toBe('2026-09-21T00:00:00-04:00')
    expect(req.request.params.get('hasta')).toBe('2026-10-05T00:00:00-04:00')
    req.flush([])
  })
})
