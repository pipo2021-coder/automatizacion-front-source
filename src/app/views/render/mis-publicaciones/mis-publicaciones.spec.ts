import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { TrabajoPublicacionesResumen } from '@/app/types'
import { MisPublicaciones } from './mis-publicaciones'

describe('MisPublicaciones', () => {
  let component: MisPublicaciones
  let fixture: ComponentFixture<MisPublicaciones>
  let httpMock: HttpTestingController

  const item = (overrides: Partial<TrabajoPublicacionesResumen> = {}): TrabajoPublicacionesResumen => ({
    trabajo_id: 't1',
    contexto: 'Nota de prueba',
    tipo: 'video',
    createdAt: '2026-07-08T14:32:00.000Z',
    destinos_resumen: { total: 4, borrador: 0, pendiente: 0, publicando: 1, publicado: 2, error: 1 },
    ...overrides,
  })

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MisPublicaciones],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents()

    fixture = TestBed.createComponent(MisPublicaciones)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => httpMock.verify())

  // La pantalla pagina server-side: pide ?page&limit y el backend responde
  // { items, total, page, limit }.
  function responderListado(items: ReturnType<typeof item>[], total = items.length) {
    httpMock.expectOne(`${environment.apiUrl}/trabajos/publicaciones?page=1&limit=15`).flush({ items, total, page: 1, limit: 15 })
  }

  it('should create', () => {
    fixture.detectChanges()
    responderListado([])

    expect(component).toBeTruthy()
  })

  it('muestra un badge por cada estado con conteo > 0, y ninguno para los que están en 0', () => {
    fixture.detectChanges()
    responderListado([item()])
    fixture.detectChanges()

    const texto = fixture.nativeElement.querySelector('tbody tr td:nth-child(3)').textContent
    expect(texto).toContain('1 publicando')
    expect(texto).toContain('2 publicado')
    expect(texto).toContain('1 error')
    expect(texto).not.toContain('borrador')
    expect(texto).not.toContain('pendiente')
  })

  it('muestra el estado vacío cuando no hay publicaciones', () => {
    fixture.detectChanges()
    responderListado([])
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('Todavía no hay publicaciones')
  })

  it('si el GET falla, muestra el mensaje de error con botón de reintentar', () => {
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/trabajos/publicaciones?page=1&limit=15`).flush('error', { status: 500, statusText: 'Server Error' })
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.alert-danger')).not.toBeNull()

    fixture.nativeElement.querySelector('.alert-danger button').click()
    responderListado([item()])
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.alert-danger')).toBeNull()
  })

  it('el botón de acción linkea a /trabajos/:id/publicar', () => {
    fixture.detectChanges()
    responderListado([item()])
    fixture.detectChanges()

    const link = fixture.nativeElement.querySelector('tbody tr a')
    expect(link.getAttribute('href')).toBe('/trabajos/t1/publicar')
  })
})
