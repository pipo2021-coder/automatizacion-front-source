import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { WritableSignal, signal } from '@angular/core'
import { provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { ProgresoTrabajoInfo, Trabajo } from '@/app/types'
import { TrabajosProgresoService } from '@core/services/trabajos-progreso.service'
import { MisTrabajos } from './mis-trabajos'

describe('MisTrabajos', () => {
  let component: MisTrabajos
  let fixture: ComponentFixture<MisTrabajos>
  let httpMock: HttpTestingController
  let trabajosProgresoSignal: WritableSignal<Map<string, ProgresoTrabajoInfo>>

  const trabajo = (overrides: Partial<Trabajo> = {}): Trabajo => ({
    _id: 't1',
    usuario_id: 'u1',
    input_path: 'input.mp4',
    tipo: 'video',
    contexto: 'Nota de prueba',
    paginas_ids: ['p1', 'p2'],
    estado_general: 'procesando',
    createdAt: '2026-07-07T00:00:00.000Z',
    updatedAt: '2026-07-07T00:00:00.000Z',
    ...overrides,
  })

  beforeEach(async () => {
    trabajosProgresoSignal = signal(new Map())

    await TestBed.configureTestingModule({
      imports: [MisTrabajos],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TrabajosProgresoService, useValue: { trabajosCorriendo: trabajosProgresoSignal } },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(MisTrabajos)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => httpMock.verify())

  // El listado pide ?page&limit y el backend responde { items, total, page,
  // limit } (sin ?page seguiría devolviendo el array plano, pero esta
  // pantalla siempre pagina).
  function responderListado(items: ReturnType<typeof trabajo>[], total = items.length) {
    httpMock.expectOne(`${environment.apiUrl}/trabajos?page=1&limit=15`).flush({ items, total, page: 1, limit: 15 })
  }

  it('should create', () => {
    fixture.detectChanges()
    responderListado([])

    expect(component).toBeTruthy()
  })

  it('muestra "Corriendo X/Y" para un trabajo procesando con progreso conocido', () => {
    trabajosProgresoSignal.set(new Map([['t1', { contexto: 'Nota de prueba', tipo: 'video', completados: 2, total: 5 }]]))

    fixture.detectChanges()
    responderListado([trabajo()])
    fixture.detectChanges()

    const badge = fixture.nativeElement.querySelector('tbody tr td:nth-child(3) span')
    expect(badge.textContent).toContain('Corriendo 2/5')
  })

  it('cae al badge de estado plano si todavía no hay progreso conocido', () => {
    fixture.detectChanges()
    responderListado([trabajo()])
    fixture.detectChanges()

    const badge = fixture.nativeElement.querySelector('tbody tr td:nth-child(3) span')
    expect(badge.textContent.trim()).toBe('Procesando')
  })

  it('cambiar de página pide esa página al backend, no corta el array en memoria', () => {
    fixture.detectChanges()
    responderListado([trabajo()], 42)
    fixture.detectChanges()

    component.irAPagina(2)
    httpMock
      .expectOne(`${environment.apiUrl}/trabajos?page=2&limit=15`)
      .flush({ items: [trabajo({ _id: 't99' })], total: 42, page: 2, limit: 15 })
    fixture.detectChanges()

    expect(component.pagina()).toBe(2)
    expect(component.trabajos().map((t) => t._id)).toEqual(['t99'])
  })

  it('vuelve a la última página con contenido si la actual quedó vacía', () => {
    fixture.detectChanges()
    responderListado([trabajo()], 42)

    component.irAPagina(3)
    // El total se achicó entre medio (quedan 10 trabajos = 1 sola página).
    httpMock.expectOne(`${environment.apiUrl}/trabajos?page=3&limit=15`).flush({ items: [], total: 10, page: 3, limit: 15 })
    responderListado([trabajo()], 10)
    fixture.detectChanges()

    expect(component.pagina()).toBe(1)
  })

  it('muestra el badge "Directo" solo en los trabajos con modo directo', () => {
    fixture.detectChanges()
    responderListado([trabajo({ _id: 't1' }), trabajo({ _id: 't2', modo: 'directo' })])
    fixture.detectChanges()

    const filas = fixture.nativeElement.querySelectorAll('tbody tr')
    const badgesDirecto = fixture.nativeElement.querySelectorAll('tbody tr span.badge.bg-primary-subtle.text-primary')

    expect(filas.length).toBe(2)
    expect(badgesDirecto.length).toBe(1)
  })
})
