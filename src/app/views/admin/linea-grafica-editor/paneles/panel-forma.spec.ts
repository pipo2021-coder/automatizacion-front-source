import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Capa } from '@/app/types'
import { PanelForma } from './panel-forma'

const SOLIDA = {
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

describe('PanelForma', () => {
  let fixture: ComponentFixture<PanelForma>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PanelForma] }).compileComponents()
    fixture = TestBed.createComponent(PanelForma)
    fixture.componentRef.setInput('capa', SOLIDA)
    fixture.detectChanges()
  })

  it('emite el color del relleno sólido conservando el modo', () => {
    const emitidos: Partial<Capa>[] = []
    fixture.componentInstance.cambio.subscribe((c) => emitidos.push(c))
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-campo="color"]')
    input.value = '#003049'
    input.dispatchEvent(new Event('change'))
    expect(emitidos).toEqual([{ relleno: { modo: 'solido', color: '#003049' } }] as Partial<Capa>[])
  })

  // Cambiar de modo no puede emitir un objeto híbrido: `{ modo: 'degradado',
  // color: ... }` tiene una clave que el tipo degradado no declara, y el
  // backend rechaza con 400 cualquier clave desconocida en el body.
  it('al pasar a degradado emite un relleno válido, sin restos del sólido', () => {
    const emitidos: Partial<Capa>[] = []
    fixture.componentInstance.cambio.subscribe((c) => emitidos.push(c))
    fixture.componentInstance.cambiarModo('degradado')
    const relleno = (emitidos[0] as unknown as { relleno: Record<string, unknown> }).relleno
    expect(relleno['modo']).toBe('degradado')
    expect(relleno['color']).toBeUndefined()
    expect((relleno['stops'] as unknown[]).length).toBe(2)
  })

  it('no deja bajar de dos paradas', () => {
    const conDegradado = {
      ...SOLIDA,
      relleno: {
        modo: 'degradado',
        angulo: 0,
        stops: [
          { offset: 0, color: '#000' },
          { offset: 1, color: '#fff' },
        ],
      },
    } as unknown as Capa
    fixture.componentRef.setInput('capa', conDegradado)
    fixture.detectChanges()
    expect(fixture.componentInstance.puedeQuitarParada()).toBe(false)
  })
})
