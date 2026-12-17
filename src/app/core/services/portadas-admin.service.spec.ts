import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { PortadaTemplate } from '@/app/types'
import { PortadasAdminService } from './portadas-admin.service'

describe('PortadasAdminService', () => {
  let service: PortadasAdminService
  let httpMock: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    service = TestBed.inject(PortadasAdminService)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('templates() hace GET a /portadas/templates', () => {
    const templates: PortadaTemplate[] = [{ slug: 'potosi-conecta', nombre: 'Potosí Conecta', total_slots: 18 }]

    service.templates().subscribe((ts) => expect(ts).toEqual(templates))

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/templates`)
    expect(req.request.method).toBe('GET')
    req.flush(templates)
  })

  it('configs() hace GET a /portadas/configs', () => {
    service.configs().subscribe((cs) => expect(cs).toEqual([]))

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/configs`)
    expect(req.request.method).toBe('GET')
    req.flush([])
  })

  it('guardarConfig() manda SIEMPRE los dos campos obligatorios', () => {
    service.guardarConfig('p1', 'potosi-conecta', true).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/configs/p1`)
    expect(req.request.method).toBe('PUT')
    expect(req.request.body).toEqual({ template_slug: 'potosi-conecta', activa: true })
    req.flush({ pagina_id: 'p1', template_slug: 'potosi-conecta', activa: true })
  })

  it('guardarConfig() manda activa:false tal cual, no lo omite', () => {
    service.guardarConfig('p1', 'potosi-conecta', false).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/configs/p1`)
    expect(req.request.body).toEqual({ template_slug: 'potosi-conecta', activa: false })
    req.flush({ pagina_id: 'p1', template_slug: 'potosi-conecta', activa: false })
  })

  it('indicadores() hace GET a /portadas/indicadores', () => {
    service.indicadores().subscribe((i) => expect(i.dolar_oficial).toBe('Bs 11,80'))

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/indicadores`)
    expect(req.request.method).toBe('GET')
    req.flush({ dolar_oficial: 'Bs 11,80' })
  })

  it('actualizarIndicadores() manda solo las claves presentes', () => {
    service.actualizarIndicadores({ ufv: '2,68' }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/indicadores`)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual({ ufv: '2,68' })
    req.flush({ ufv: '2,68' })
  })

  it('actualizarIndicadores() acepta el mapa de clima por región', () => {
    service.actualizarIndicadores({ clima_por_region: { 'Potosí': '12°/-2°' } }).subscribe()

    const req = httpMock.expectOne(`${environment.apiUrl}/portadas/indicadores`)
    expect(req.request.body).toEqual({ clima_por_region: { 'Potosí': '12°/-2°' } })
    req.flush({ clima_por_region: { 'Potosí': '12°/-2°' } })
  })
})
