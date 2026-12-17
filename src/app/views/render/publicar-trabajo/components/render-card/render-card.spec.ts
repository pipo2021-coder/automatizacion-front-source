import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Destino, RenderJob } from '@/app/types'
import { RenderCard } from './render-card'

describe('RenderCard', () => {
  let fixture: ComponentFixture<RenderCard>

  const render = (overrides: Partial<RenderJob> = {}): RenderJob => ({
    _id: 'r1',
    trabajo_id: 't1',
    pagina_id: 'p1',
    estado: 'aceptado',
    createdAt: '',
    updatedAt: '',
    ...overrides,
  })

  const destino = (overrides: Partial<Destino> = {}): Destino => ({
    _id: 'd1',
    render_id: 'r1',
    pagina_id: 'p1',
    plataforma: 'facebook',
    estado: 'borrador',
    incluido: true,
    tipo_publicacion: 'post',
    intentos: 0,
    caption: 'caption compartido',
    hashtags: ['#a', '#b'],
    ...overrides,
  })

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RenderCard],
    }).compileComponents()

    fixture = TestBed.createComponent(RenderCard)
  })

  function setUp(opts: { destinos?: Destino[]; expandido?: boolean; seleccionado?: boolean; tipoTrabajo?: 'video' | 'imagen' } = {}) {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('nombrePagina', 'Radar Illimani')
    fixture.componentRef.setInput('fbPageId', 'fb1')
    fixture.componentRef.setInput('destinos', opts.destinos ?? [destino()])
    fixture.componentRef.setInput('tipoTrabajo', opts.tipoTrabajo ?? 'video')
    fixture.componentRef.setInput('expandido', opts.expandido ?? false)
    fixture.componentRef.setInput('seleccionado', opts.seleccionado ?? false)
    fixture.detectChanges()
  }

  it('muestra el nombre de página y el tipo/estado en el header, sin necesidad de expandir', () => {
    setUp()
    const texto = fixture.nativeElement.textContent
    expect(texto).toContain('Radar Illimani')
    expect(texto).toContain('video')
    expect(texto).toContain('aceptado')
  })

  it('muestra el avatar de la página (no un thumbnail del render) con su fbPageId y nombre', () => {
    setUp()
    const avatar = fixture.nativeElement.querySelector('app-pagina-avatar')
    expect(avatar).not.toBeNull()
    expect(fixture.debugElement.query((de) => de.name === 'app-pagina-avatar').componentInstance.fbPageId).toBe('fb1')
    expect(fixture.debugElement.query((de) => de.name === 'app-pagina-avatar').componentInstance.nombre).toBe('Radar Illimani')
  })

  it('muestra "Instagram no disponible" si no hay destino de esa plataforma', () => {
    setUp({ destinos: [destino({ plataforma: 'facebook' })] })
    expect(fixture.nativeElement.textContent).toContain('Instagram no disponible')
  })

  it('no muestra el cuerpo si expandido=false', () => {
    setUp({ expandido: false })
    expect(fixture.nativeElement.querySelector('.render-card__body')).toBeNull()
  })

  it('muestra el cuerpo con un app-platform-row por destino si expandido=true', () => {
    setUp({
      expandido: true,
      destinos: [destino({ _id: 'd1', plataforma: 'facebook' }), destino({ _id: 'd2', plataforma: 'instagram' })],
    })
    expect(fixture.nativeElement.querySelectorAll('app-platform-row').length).toBe(2)
  })

  it('click en el header emite toggle', () => {
    setUp()
    let emitido = false
    fixture.componentInstance.toggle.subscribe(() => (emitido = true))
    fixture.nativeElement.querySelector('.render-card__head').click()
    expect(emitido).toBeTrue()
  })

  it('el mouseenter sobre la card entera emite hover (dispara el preview sin necesitar click)', () => {
    setUp()
    let emitido = false
    fixture.componentInstance.hover.subscribe(() => (emitido = true))
    fixture.nativeElement.querySelector('.render-card').dispatchEvent(new MouseEvent('mouseenter'))
    expect(emitido).toBeTrue()
  })

  it('el caption/hashtags del editor se siembran desde el primer destino', () => {
    setUp({ expandido: true, destinos: [destino({ caption: 'texto X', hashtags: ['#uno', '#dos'] })] })
    expect(fixture.componentInstance.captionLocal()).toBe('texto X')
    expect(fixture.componentInstance.hashtagsLocal()).toEqual(['#uno', '#dos'])
  })

  it('blur del textarea de caption emite guardarCaption con los hashtags actuales', () => {
    setUp({ expandido: true })
    let recibido: { caption: string; hashtags: string[] } | undefined
    fixture.componentInstance.guardarCaption.subscribe((v) => (recibido = v))

    fixture.componentInstance.captionLocal.set('nuevo caption')
    fixture.componentInstance.hashtagsLocal.set(['#x', '#y'])
    fixture.componentInstance.onBlurCaption()

    expect(recibido).toEqual({ caption: 'nuevo caption', hashtags: ['#x', '#y'] })
  })

  it('onCambiarHashtags emite guardarCaption de inmediato, con el caption actual', () => {
    setUp({ expandido: true, destinos: [destino({ caption: 'caption existente' })] })
    let recibido: { caption: string; hashtags: string[] } | undefined
    fixture.componentInstance.guardarCaption.subscribe((v) => (recibido = v))

    fixture.componentInstance.onCambiarHashtags(['#nuevo'])

    expect(recibido).toEqual({ caption: 'caption existente', hashtags: ['#nuevo'] })
    expect(fixture.componentInstance.hashtagsLocal()).toEqual(['#nuevo'])
  })

  it('re-emite toggleIncluido de un PlatformRow como cambiarDestino con el destinoId correcto', () => {
    setUp({ expandido: true, destinos: [destino({ _id: 'd1' })] })
    let recibido: any
    fixture.componentInstance.cambiarDestino.subscribe((v) => (recibido = v))

    fixture.nativeElement.querySelector('app-platform-row .toggle').click()

    expect(recibido).toEqual({ destinoId: 'd1', cambios: { incluido: false } })
  })

  it('"Publicar render" se habilita con un programado aunque no haya borradores (brief §3.2)', () => {
    setUp({ destinos: [destino({ estado: 'programado', programado_para: '2026-09-23T22:00:00Z' })] })
    expect(fixture.componentInstance.hayPublicables()).toBeTrue()
  })

  it('"Publicar render" sigue deshabilitado si solo hay publicados', () => {
    setUp({ destinos: [destino({ estado: 'publicado' })] })
    expect(fixture.componentInstance.hayPublicables()).toBeFalse()
  })

  it('si render().plataforma==="facebook" (modo directo), muestra solo el chip de Facebook, no "Instagram no disponible"', () => {
    setUp({
      destinos: [destino({ _id: 'd-fb', plataforma: 'facebook' })],
    })
    fixture.componentRef.setInput('render', render({ plataforma: 'facebook' }))
    fixture.detectChanges()

    const texto = fixture.nativeElement.textContent
    expect(texto).toContain('Facebook')
    expect(texto).not.toContain('Instagram no disponible')
  })

  it('si render().plataforma==="instagram" (modo directo), muestra solo el chip de Instagram, no la otra red', () => {
    setUp({
      destinos: [destino({ _id: 'd-ig', plataforma: 'instagram' })],
    })
    fixture.componentRef.setInput('render', render({ plataforma: 'instagram' }))
    fixture.detectChanges()

    const texto = fixture.nativeElement.textContent
    expect(texto).toContain('Instagram')
    expect(texto).not.toContain('Facebook')
  })
})
