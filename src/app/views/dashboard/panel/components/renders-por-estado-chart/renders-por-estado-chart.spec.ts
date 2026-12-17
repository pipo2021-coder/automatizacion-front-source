import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RenderJobEstado } from '@/app/types'
import { RendersPorEstadoChart } from './renders-por-estado-chart'

describe('RendersPorEstadoChart', () => {
  let fixture: ComponentFixture<RendersPorEstadoChart>

  const rendersPorEstado: Record<RenderJobEstado, number> = {
    pendiente: 1,
    renderizando: 2,
    listo: 3,
    error: 4,
    aceptado: 5,
    descartado: 6,
    guardado: 7,
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RendersPorEstadoChart],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(RendersPorEstadoChart)
    fixture.componentInstance.rendersPorEstado = rendersPorEstado
  })

  it('should create', () => {
    fixture.detectChanges()
    expect(fixture.componentInstance).toBeTruthy()
  })

  it('getOptions() arma un gráfico de barras horizontales con las 7 categorías', () => {
    const config = fixture.componentInstance.getOptions()

    expect(config.type).toBe('bar')
    expect(config.options?.indexAxis).toBe('y')
    expect(config.data.labels).toEqual(['Pendiente', 'Renderizando', 'Listo', 'Error', 'Aceptado', 'Guardado', 'Descartado'])
    expect(config.data.datasets[0].data).toEqual([1, 2, 3, 4, 5, 7, 6])
  })
})
