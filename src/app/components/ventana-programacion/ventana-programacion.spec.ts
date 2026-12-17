import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideFlatpickrDefaults } from 'angularx-flatpickr'
import { VentanaProgramacion } from './ventana-programacion'
import { Ventana } from '@/app/core/programacion/ventana'

describe('VentanaProgramacion', () => {
  let fixture: ComponentFixture<VentanaProgramacion>
  let comp: VentanaProgramacion
  let emitidas: (Ventana | null)[]
  const ahora = new Date('2026-09-23T14:00:00Z') // 10:00 La Paz

  function crear(cantidad: number, extra: Record<string, unknown> = {}) {
    fixture = TestBed.createComponent(VentanaProgramacion)
    comp = fixture.componentInstance
    fixture.componentRef.setInput('cantidad', cantidad)
    fixture.componentRef.setInput('ahora', () => ahora)
    for (const [k, v] of Object.entries(extra)) fixture.componentRef.setInput(k, v)
    emitidas = []
    comp.ventana.subscribe((v) => emitidas.push(v))
    fixture.detectChanges()
  }

  // FlatpickrDefaults no es providedIn root: la app lo provee en app.ts, los tests a mano.
  beforeEach(() => TestBed.configureTestingModule({ imports: [VentanaProgramacion], providers: [provideFlatpickrDefaults()] }))
  afterEach(async () => {
    await Promise.resolve()
    await Promise.resolve()
    fixture?.destroy()
  })

  it('arranca con una ventana válida por defecto y la emite', () => {
    crear(12)
    expect(comp.error()).toBeNull()
    expect(emitidas.at(-1)).not.toBeNull()
  })

  it('arma ISO con offset La Paz desde fecha + horas', () => {
    crear(12)
    comp.fecha.set('2026-09-23')
    comp.desde.set('18:00')
    comp.hasta.set('21:00')
    fixture.detectChanges()
    expect(emitidas.at(-1)).toEqual({ inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' })
    expect(comp.texto()).toContain('uno cada ~15 min')
  })

  it('"Hasta" menor que "Desde" se toma como el día siguiente', () => {
    crear(4)
    comp.fecha.set('2026-09-23')
    comp.desde.set('23:00')
    comp.hasta.set('01:00')
    fixture.detectChanges()
    expect(comp.cruzaMedianoche()).toBeTrue()
    expect(emitidas.at(-1)?.fin).toBe('2026-09-24T01:00:00-04:00')
  })

  it('ventana inválida emite null y expone el error', () => {
    crear(10)
    comp.fecha.set('2026-09-23')
    comp.desde.set('18:00')
    comp.hasta.set('18:01')
    fixture.detectChanges()
    expect(emitidas.at(-1)).toBeNull()
    expect(comp.error()).toContain('muy corta')
  })

  it('con 1 destino muestra un solo campo y fin = inicio', () => {
    crear(1)
    expect(comp.soloUnaHora()).toBeTrue()
    comp.fecha.set('2026-09-23')
    comp.desde.set('18:00')
    fixture.detectChanges()
    expect(emitidas.at(-1)).toEqual({ inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T18:00:00-04:00' })
    expect(fixture.nativeElement.querySelector('[data-test="hasta"]')).toBeNull()
  })

  it('con permiteHoraExacta, el toggle "Hora exacta" colapsa a un campo', () => {
    crear(2, { permiteHoraExacta: true })
    expect(comp.soloUnaHora()).toBeFalse()
    comp.horaExacta.set(true)
    fixture.detectChanges()
    expect(comp.soloUnaHora()).toBeTrue()
    expect(comp.error()).toBeNull()
  })

  it('siembra desde "inicial" (reprogramar)', () => {
    crear(3, { inicial: { inicio: '2026-09-25T22:00:00Z', fin: '2026-09-26T01:00:00Z' } })
    expect(comp.fecha()).toBe('2026-09-25')
    expect(comp.desde()).toBe('18:00')
    expect(comp.hasta()).toBe('21:00')
  })

  it('aplicarAtajo copia fecha y horas', () => {
    crear(5)
    comp.aplicarAtajo({ etiqueta: 'Mañana 8–12', fecha: '2026-09-24', desde: '08:00', hasta: '12:00' })
    fixture.detectChanges()
    expect(emitidas.at(-1)).toEqual({ inicio: '2026-09-24T08:00:00-04:00', fin: '2026-09-24T12:00:00-04:00' })
  })
})
