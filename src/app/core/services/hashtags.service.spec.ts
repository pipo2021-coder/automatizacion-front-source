import { TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { environment } from '@/environments/environment'
import { HashtagsService } from './hashtags.service'

describe('HashtagsService', () => {
  let service: HashtagsService
  let httpMock: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(HashtagsService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('buscar() hace GET a /hashtags con el query y limit=10', () => {
    service.buscar('bol').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/hashtags?q=bol&limit=10`)
    expect(req.request.method).toBe('GET')
    req.flush(['#Bolivia', '#BoliviaTransporte'])
  })

  it('buscar() codifica caracteres especiales del query en la URL', () => {
    service.buscar('#bol iv').subscribe()
    const req = httpMock.expectOne(`${environment.apiUrl}/hashtags?q=${encodeURIComponent('#bol iv')}&limit=10`)
    expect(req.request.method).toBe('GET')
    req.flush([])
  })

  it('buscar() devuelve el array de strings tal cual llega', () => {
    let recibido: string[] | undefined
    service.buscar('bol').subscribe((v) => (recibido = v))
    httpMock.expectOne(`${environment.apiUrl}/hashtags?q=bol&limit=10`).flush(['#Bolivia'])
    expect(recibido).toEqual(['#Bolivia'])
  })
})
