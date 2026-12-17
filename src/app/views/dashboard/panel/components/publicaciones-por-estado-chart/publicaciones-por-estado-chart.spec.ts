import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { DestinoEstado } from '@/app/types'
import { PublicacionesPorEstadoChart } from './publicaciones-por-estado-chart'

describe('PublicacionesPorEstadoChart', () => {
  let fixture: ComponentFixture<PublicacionesPorEstadoChart>

  const publicacionesPorEstado: Record<DestinoEstado, number> = {
    borrador: 1,
    programado: 6,
    pendiente: 2,
    publicando: 3,
    publicado: 4,
    error: 5,
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicacionesPorEstadoChart],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(PublicacionesPorEstadoChart)
    fixture.componentInstance.publicacionesPorEstado = publicacionesPorEstado
  })

  it('should create', () => {
    fixture.detectChanges()
    expect(fixture.componentInstance).toBeTruthy()
  })

  it('getOptions() arma un gráfico de barras horizontales con las 6 categorías', () => {
    const config = fixture.componentInstance.getOptions()

    expect(config.type).toBe('bar')
    expect(config.options?.indexAxis).toBe('y')
    expect(config.data.labels).toEqual(['Borrador', 'Programado', 'Pendiente', 'Publicando', 'Publicado', 'Error'])
    expect(config.data.datasets[0].data).toEqual([1, 6, 2, 3, 4, 5])
  })

  it('getOptions() no rompe con 0 si el backend todavía no manda la clave "programado" (estado nuevo)', () => {
    const { programado: _omitido, ...sinProgramado } = publicacionesPorEstado
    fixture.componentInstance.publicacionesPorEstado = sinProgramado as Record<DestinoEstado, number>

    const config = fixture.componentInstance.getOptions()

    expect(config.data.datasets[0].data).toEqual([1, 0, 2, 3, 4, 5])
  })
})
