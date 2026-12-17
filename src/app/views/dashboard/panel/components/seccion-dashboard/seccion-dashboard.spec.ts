import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { SeccionDashboard } from '@/app/types'
import { SeccionDashboardCard } from './seccion-dashboard'

describe('SeccionDashboardCard', () => {
  let fixture: ComponentFixture<SeccionDashboardCard>

  const seccionBase: SeccionDashboard = {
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
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SeccionDashboardCard],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(SeccionDashboardCard)
  })

  it('sin usuarios_activos_7d (personal), no muestra la tile de usuarios activos', () => {
    fixture.componentInstance.seccion = seccionBase
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).not.toContain('Usuarios activos')
  })

  it('con usuarios_activos_7d (global), muestra la tile de usuarios activos', () => {
    fixture.componentInstance.seccion = { ...seccionBase, actividad: { ...seccionBase.actividad, usuarios_activos_7d: 3 } }
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('Usuarios activos')
  })

  it('formatea tasa_exito_7d null como — (no 0%)', () => {
    fixture.componentInstance.seccion = { ...seccionBase, actividad: { ...seccionBase.actividad, tasa_exito_7d: null } }
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('—')
    expect(fixture.nativeElement.textContent).not.toContain('0.0%')
  })

  it('muestra los dos promedios de rendimiento formateados en mm:ss', () => {
    fixture.componentInstance.seccion = seccionBase
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('0:01')
    expect(fixture.nativeElement.textContent).toContain('0:04')
  })

  it('muestra las publicaciones (7d) y la tasa de éxito de publicaciones formateada', () => {
    fixture.componentInstance.seccion = seccionBase
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('Publicaciones (7d)')
    expect(fixture.nativeElement.textContent).toContain('85.7%')
  })

  it('formatea tasa_exito_7d null de publicaciones como — (no 0%)', () => {
    fixture.componentInstance.seccion = { ...seccionBase, publicaciones: { ...seccionBase.publicaciones, tasa_exito_7d: null } }
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('app-publicaciones-por-estado-chart')).not.toBeNull()
    expect(fixture.nativeElement.textContent).not.toContain('0.0%')
  })
})
