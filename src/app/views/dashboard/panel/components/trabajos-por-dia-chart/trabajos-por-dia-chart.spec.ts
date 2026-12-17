import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { TrabajosPorDiaChart } from './trabajos-por-dia-chart'

describe('TrabajosPorDiaChart', () => {
  let fixture: ComponentFixture<TrabajosPorDiaChart>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TrabajosPorDiaChart],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(TrabajosPorDiaChart)
    fixture.componentInstance.serieDiaria = [
      { fecha: '2026-07-01', trabajos: 2 },
      { fecha: '2026-07-02', trabajos: 5 },
    ]
  })

  it('should create', () => {
    fixture.detectChanges()
    expect(fixture.componentInstance).toBeTruthy()
  })

  it('getOptions() arma un gráfico de barras con las fechas y trabajos de la serie', () => {
    const config = fixture.componentInstance.getOptions()

    expect(config.type).toBe('bar')
    expect(config.data.labels).toEqual(['2026-07-01', '2026-07-02'])
    expect(config.data.datasets[0].data).toEqual([2, 5])
  })
})
