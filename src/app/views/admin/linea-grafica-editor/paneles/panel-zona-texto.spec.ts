import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Capa } from '@/app/types'
import { PanelZonaTexto } from './panel-zona-texto'

const TITULO = {
  id: 'titulo_1',
  nombre: 'Titular',
  tipo: 'titulo',
  visible: true,
  bloqueada: false,
  x: 80,
  y: 1696,
  w: 920,
  h: 84,
  fuente: 'assets/radar/fuente.ttf',
  tamano: 52,
  color: '#FFD400',
  anchor: 'abajo',
  align: 'izquierda',
} as unknown as Capa

describe('PanelZonaTexto', () => {
  let fixture: ComponentFixture<PanelZonaTexto>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PanelZonaTexto] }).compileComponents()
    fixture = TestBed.createComponent(PanelZonaTexto)
    fixture.componentRef.setInput('capa', TITULO)
    fixture.detectChanges()
  })

  it('emite el interlineado como número', () => {
    const emitidos: Partial<Capa>[] = []
    fixture.componentInstance.cambio.subscribe((c) => emitidos.push(c))
    const input: HTMLInputElement = fixture.nativeElement.querySelector(
      '[data-campo="interlineado"]',
    )
    input.value = '1.05'
    input.dispatchEvent(new Event('change'))
    expect(emitidos).toEqual([{ interlineado: 1.05 }] as Partial<Capa>[])
  })

  // Guardián del modelo (the project notes §19.10): sombra y opacidad SÍ existen en
  // una zona de texto desde que el backend las habilitó (drawtext trae
  // shadowx/shadowy/shadowcolor y alpha). Lo que sigue sin existir es
  // desenfoque, rotación y el objeto `efectos` de las gráficas: si alguien
  // "unifica" los paneles y los monta acá, esto lo frena antes del 400.
  it('no ofrece desenfoque, rotación ni efectos de gráfica', () => {
    const html: string = fixture.nativeElement.innerHTML
    expect(html).not.toContain('desenfoque')
    expect(html).not.toContain('efectos')
    expect(fixture.nativeElement.querySelector('[data-campo="rotacion"]')).toBeNull()
    expect(fixture.nativeElement.querySelector('[data-campo="desenfoque"]')).toBeNull()
  })

  it('ofrece sombra y opacidad, que drawtext sí soporta', () => {
    const html: string = fixture.nativeElement.innerHTML
    expect(html).toContain('sombra')
    expect(html).toContain('opacidad')
  })

  // El halo es el equivalente para texto de lo que la sombra es para las
  // gráficas: sí existe, y es lo que hay que ofrecer en su lugar.
  it('ofrece halo, que es el equivalente para texto', () => {
    expect(fixture.nativeElement.querySelector('[data-campo="halo"]')).not.toBeNull()
  })
})
