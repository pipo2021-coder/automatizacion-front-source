import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { Pagina } from '@/app/types'
import { PaginasService } from './paginas.service'

describe('PaginasService', () => {
  let service: PaginasService
  let httpMock: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(PaginasService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('getPaginasModoDirecto() hace GET a /paginas?modo=directo', () => {
    const paginas: Pagina[] = [
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: '', overlay_formats: [], font_path: '', font_color: '' },
    ]

    service.getPaginasModoDirecto().subscribe((resultado) => {
      expect(resultado).toEqual(paginas)
    })

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas?modo=directo`)
    expect(req.request.method).toBe('GET')
    req.flush(paginas)
  })

  it('getPaginasModoWordpress() hace GET a /paginas?modo=wordpress', () => {
    const paginas: Pagina[] = [
      {
        _id: 'p1',
        nombre: 'Radar Illimani',
        fb_page_id: 'fb1',
        ig_business_id: '',
        overlay_formats: [],
        font_path: '',
        font_color: '',
        wordpress_url: 'https://radarillimani.com',
      },
    ]

    service.getPaginasModoWordpress().subscribe((resultado) => {
      expect(resultado).toEqual(paginas)
    })

    const req = httpMock.expectOne(`${environment.apiUrl}/paginas?modo=wordpress`)
    expect(req.request.method).toBe('GET')
    req.flush(paginas)
  })
})
