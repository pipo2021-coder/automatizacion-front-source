import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { Pagina, RenderJob } from '@/app/types'
import { PublishWidget } from './publish-widget'

describe('PublishWidget', () => {
  let fixture: ComponentFixture<PublishWidget>

  const pagina = (overrides: Partial<Pagina> = {}): Pagina => ({
    _id: 'p1',
    nombre: 'Radar Illimani',
    fb_page_id: 'fb1',
    ig_business_id: 'ig1',
    overlay_formats: [],
    font_path: '',
    font_color: '',
    ...overrides,
  })

  const render = (overrides: Partial<RenderJob> = {}): RenderJob => ({
    _id: 'r1',
    trabajo_id: 't1',
    pagina_id: 'p1',
    estado: 'aceptado',
    createdAt: '',
    updatedAt: '',
    ...overrides,
  })

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublishWidget],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(PublishWidget)
    fixture.componentRef.setInput('trabajoId', 't1')
  })

  it('no se muestra si no hay renders aceptados', () => {
    fixture.componentRef.setInput('renders', [render({ estado: 'listo' }), render({ _id: 'r2', estado: 'descartado' })])
    fixture.componentRef.setInput('paginasPorId', new Map([['p1', pagina()]]))
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.publish-widget')).toBeNull()
  })

  it('reacciona cuando renders cambia después del primer render (ej. el usuario acepta un render en vivo)', () => {
    fixture.componentRef.setInput('renders', [render({ estado: 'listo' })])
    fixture.componentRef.setInput('paginasPorId', new Map([['p1', pagina()]]))
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.publish-widget')).toBeNull()

    fixture.componentRef.setInput('renders', [render({ estado: 'aceptado' })])
    fixture.detectChanges()

    const widget = fixture.nativeElement.querySelector('.publish-widget')
    expect(widget).not.toBeNull()
    expect(widget.textContent).toContain('1 video aceptado para publicar')
  })

  it('se muestra con el conteo correcto, contando solo los renders en estado aceptado', () => {
    fixture.componentRef.setInput('renders', [
      render({ _id: 'r1', estado: 'aceptado' }),
      render({ _id: 'r2', estado: 'listo' }),
      render({ _id: 'r3', estado: 'aceptado' }),
    ])
    fixture.componentRef.setInput('paginasPorId', new Map([['p1', pagina()]]))
    fixture.detectChanges()

    const widget = fixture.nativeElement.querySelector('.publish-widget')
    expect(widget).not.toBeNull()
    expect(widget.textContent).toContain('2 videos aceptados para publicar')
  })

  it('usa singular cuando hay exactamente 1 render aceptado', () => {
    fixture.componentRef.setInput('renders', [render({ estado: 'aceptado' })])
    fixture.componentRef.setInput('paginasPorId', new Map([['p1', pagina()]]))
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('1 video aceptado para publicar')
  })

  it('detecta Facebook e Instagram por la presencia de fb_page_id/ig_business_id', () => {
    fixture.componentRef.setInput('renders', [
      render({ _id: 'r1', pagina_id: 'p1', estado: 'aceptado' }),
      render({ _id: 'r2', pagina_id: 'p2', estado: 'aceptado' }),
    ])
    fixture.componentRef.setInput(
      'paginasPorId',
      new Map([
        ['p1', pagina({ _id: 'p1', nombre: 'Con ambas', fb_page_id: 'fb1', ig_business_id: 'ig1' })],
        ['p2', pagina({ _id: 'p2', nombre: 'Solo Instagram', fb_page_id: '', ig_business_id: 'ig2' })],
      ])
    )
    fixture.detectChanges()

    const filas = fixture.componentInstance.filas()
    expect(filas.find((f) => f.nombre === 'Con ambas')).toEqual(jasmine.objectContaining({ tieneFacebook: true, tieneInstagram: true }))
    expect(filas.find((f) => f.nombre === 'Solo Instagram')).toEqual(jasmine.objectContaining({ tieneFacebook: false, tieneInstagram: true }))
  })

  it('usa el pagina_id crudo como nombre si la página no está en el mapa, sin marcar ninguna plataforma', () => {
    fixture.componentRef.setInput('renders', [render({ pagina_id: 'p-desconocida', estado: 'aceptado' })])
    fixture.componentRef.setInput('paginasPorId', new Map())
    fixture.detectChanges()

    const filas = fixture.componentInstance.filas()
    expect(filas[0]).toEqual({ paginaId: 'p-desconocida', nombre: 'p-desconocida', tieneFacebook: false, tieneInstagram: false })
  })

  it('toggleExpandido alterna la visibilidad de la tabla, que aparece arriba de la fila de conteo', () => {
    fixture.componentRef.setInput('renders', [render({ estado: 'aceptado' })])
    fixture.componentRef.setInput('paginasPorId', new Map([['p1', pagina()]]))
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('table')).toBeNull()

    fixture.componentInstance.toggleExpandido()
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('table')).not.toBeNull()

    fixture.componentInstance.toggleExpandido()
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('table')).toBeNull()
  })

  it('publicar() navega a /trabajos/:id/publicar', () => {
    fixture.componentRef.setInput('renders', [render({ estado: 'aceptado' })])
    fixture.componentRef.setInput('paginasPorId', new Map([['p1', pagina()]]))
    fixture.detectChanges()

    const router = TestBed.inject(Router)
    spyOn(router, 'navigate')

    fixture.componentInstance.publicar()

    expect(router.navigate).toHaveBeenCalledWith(['/trabajos', 't1', 'publicar'])
  })
})
