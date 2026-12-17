import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Capa } from '@/app/types'
import { PanelTextoFijo } from './panel-texto-fijo'

const CAPA = {
  id: 'texto_fijo_1',
  nombre: 'Zócalo',
  tipo: 'texto_fijo',
  visible: true,
  bloqueada: false,
  x: 60,
  y: 1800,
  w: 900,
  h: 60,
  texto: 'Texto fijo',
  fuente: 'assets/radar/fuente.ttf',
  tamano: 40,
  color: 'white',
  align: 'izquierda',
} as unknown as Capa

describe('PanelTextoFijo', () => {
  let fixture: ComponentFixture<PanelTextoFijo>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PanelTextoFijo] }).compileComponents()
    fixture = TestBed.createComponent(PanelTextoFijo)
    fixture.componentRef.setInput('capa', CAPA)
    fixture.detectChanges()
  })

  it('emite el texto editado', () => {
    const emitidos: Partial<Capa>[] = []
    fixture.componentInstance.cambio.subscribe((c) => emitidos.push(c))
    const area: HTMLTextAreaElement = fixture.nativeElement.querySelector('[data-campo="texto"]')
    area.value = 'EN VIVO'
    area.dispatchEvent(new Event('change'))
    expect(emitidos).toEqual([{ texto: 'EN VIVO' }] as Partial<Capa>[])
  })

  // La fuente es carril B (necesita GET /paginas/:id/fuentes). Hasta entonces
  // se muestra en solo lectura: un campo libre invitaría a tipear una ruta a
  // mano, que es justo el error que el selector va a evitar.
  it('muestra la fuente en solo lectura', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-campo="fuente"]')
    expect(input.readOnly).toBe(true)
    expect(input.value).toBe('assets/radar/fuente.ttf')
  })
})
