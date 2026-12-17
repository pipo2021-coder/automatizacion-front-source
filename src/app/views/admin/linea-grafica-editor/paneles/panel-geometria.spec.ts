import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Capa } from '@/app/types'
import { PanelGeometria } from './panel-geometria'

const CAPA = {
  id: 'titulo_1',
  nombre: 'Titular',
  tipo: 'titulo',
  visible: true,
  bloqueada: false,
  x: 80,
  y: 1696,
  w: 920,
  h: 84,
  fuente: 'a.ttf',
  tamano: 52,
  color: 'white',
  anchor: 'abajo',
  align: 'izquierda',
} as unknown as Capa

describe('PanelGeometria', () => {
  let fixture: ComponentFixture<PanelGeometria>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PanelGeometria] }).compileComponents()
    fixture = TestBed.createComponent(PanelGeometria)
    fixture.componentRef.setInput('capa', CAPA)
    fixture.detectChanges()
  })

  it('emite el campo cambiado con su valor numérico', () => {
    const emitidos: Partial<Capa>[] = []
    fixture.componentInstance.cambio.subscribe((c) => emitidos.push(c))

    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-campo="x"]')
    input.value = '120'
    input.dispatchEvent(new Event('change'))

    // Número, no string: el backend rechaza un `x` de tipo string, y un
    // `+$event.target.value` olvidado es el error clásico acá.
    expect(emitidos).toEqual([{ x: 120 }])
  })

  it('deshabilita los campos de una capa bloqueada', () => {
    fixture.componentRef.setInput('capa', { ...CAPA, bloqueada: true })
    fixture.detectChanges()
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-campo="x"]')
    expect(input.disabled).toBe(true)
  })
})
