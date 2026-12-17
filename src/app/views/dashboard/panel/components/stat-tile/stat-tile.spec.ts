import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { CountUpDirective } from 'ngx-countup'
import { StatTile } from './stat-tile'

describe('StatTile', () => {
  let fixture: ComponentFixture<StatTile>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatTile],
    }).compileComponents()

    fixture = TestBed.createComponent(StatTile)
  })

  it('muestra el título', () => {
    fixture.componentInstance.valor = 12
    fixture.componentInstance.titulo = 'Trabajos (7d)'
    fixture.componentInstance.icono = 'clapperboard'
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('Trabajos (7d)')
  })

  it('con un valor numérico, renderiza el span animado de countUp', () => {
    fixture.componentInstance.valor = 12
    fixture.componentInstance.titulo = 'Trabajos (7d)'
    fixture.componentInstance.icono = 'clapperboard'
    fixture.detectChanges()

    expect(fixture.debugElement.query(By.directive(CountUpDirective))).not.toBeNull()
  })

  it('con un valor string (ya formateado), lo muestra tal cual sin animar', () => {
    fixture.componentInstance.valor = '—'
    fixture.componentInstance.titulo = 'Tasa de éxito (7d)'
    fixture.componentInstance.icono = 'circle-check-big'
    fixture.detectChanges()

    expect(fixture.debugElement.query(By.directive(CountUpDirective))).toBeNull()
    expect(fixture.nativeElement.textContent).toContain('—')
  })
})
