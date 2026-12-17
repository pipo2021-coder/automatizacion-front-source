import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Capa } from '@/app/types'
import { PanelGrafica } from './panel-grafica'

const FORMA = {
  id: 'forma_1',
  nombre: 'Franja',
  tipo: 'forma',
  visible: true,
  bloqueada: false,
  x: 0,
  y: 1600,
  w: 1080,
  h: 320,
  relleno: { modo: 'solido', color: '#C1121F' },
} as unknown as Capa

describe('PanelGrafica', () => {
  let fixture: ComponentFixture<PanelGrafica>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PanelGrafica] }).compileComponents()
    fixture = TestBed.createComponent(PanelGrafica)
    fixture.componentRef.setInput('capa', FORMA)
    fixture.detectChanges()
  })

  it('emite la opacidad como número', () => {
    const emitidos: Partial<Capa>[] = []
    fixture.componentInstance.cambio.subscribe((c) => emitidos.push(c))
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-campo="opacidad"]')
    input.value = '0.5'
    input.dispatchEvent(new Event('change'))
    expect(emitidos).toEqual([{ opacidad: 0.5 }])
  })

  // La sombra es un objeto anidado: emitir `{ dx: 4 }` plano perdería el resto
  // del objeto al hacer el spread en el padre. Tiene que viajar entera.
  it('emite la sombra como objeto completo, conservando los otros campos', () => {
    const conSombra = {
      ...FORMA,
      efectos: { sombra: { dx: 0, dy: 4, desenfoque: 12, color: '#000', alfa: 0.35 } },
    } as unknown as Capa
    fixture.componentRef.setInput('capa', conSombra)
    fixture.detectChanges()

    const emitidos: Partial<Capa>[] = []
    fixture.componentInstance.cambio.subscribe((c) => emitidos.push(c))
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-campo="sombra-dx"]')
    input.value = '8'
    input.dispatchEvent(new Event('change'))

    expect(emitidos).toEqual([
      { efectos: { sombra: { dx: 8, dy: 4, desenfoque: 12, color: '#000', alfa: 0.35 } } },
    ] as Partial<Capa>[])
  })
})
