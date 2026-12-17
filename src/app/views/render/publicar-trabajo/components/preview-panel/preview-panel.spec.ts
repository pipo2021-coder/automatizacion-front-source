import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Destino, RenderJob } from '@/app/types'
import { PreviewPanel } from './preview-panel'

describe('PreviewPanel', () => {
  let fixture: ComponentFixture<PreviewPanel>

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
    caption: 'caption fb',
    hashtags: ['#a'],
    ...overrides,
  })

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PreviewPanel] }).compileComponents()
    fixture = TestBed.createComponent(PreviewPanel)
  })

  it('muestra un placeholder si no hay render seleccionado', () => {
    fixture.detectChanges()
    expect(fixture.nativeElement.textContent).toContain('Selecciona un render');
  })

  it('muestra el caption/hashtags del destino de la pestaña activa (Facebook por defecto)', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('nombrePagina', 'Radar Illimani')
    fixture.componentRef.setInput('destinos', [
      destino({ plataforma: 'facebook', caption: 'texto fb', hashtags: ['#fb'] }),
      destino({ _id: 'd2', plataforma: 'instagram', caption: 'texto ig', hashtags: ['#ig'] }),
    ])
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('texto fb')
    expect(fixture.nativeElement.textContent).toContain('#fb')
  })

  it('cambiar de pestaña muestra el caption del otro destino', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('nombrePagina', 'Radar Illimani')
    fixture.componentRef.setInput('destinos', [
      destino({ plataforma: 'facebook', caption: 'texto fb' }),
      destino({ _id: 'd2', plataforma: 'instagram', caption: 'texto ig' }),
    ])
    fixture.detectChanges()

    fixture.componentInstance.pestana.set('instagram')
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('texto ig')
  })

  it('deshabilita la pestaña de una plataforma sin destino', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('destinos', [destino({ plataforma: 'facebook' })])
    fixture.detectChanges()

    const botones = fixture.nativeElement.querySelectorAll('.preview-tabs button')
    const ig = Array.from(botones).find((b: any) => b.textContent.trim() === 'Instagram') as HTMLButtonElement
    expect(ig.disabled).toBeTrue()
  })

  it('muestra <img> con el preview tanto si tipoTrabajo es video como si es imagen', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('destinos', [destino()])
    fixture.componentRef.setInput('previewUrl', 'blob:fake')
    fixture.componentRef.setInput('tipoTrabajo', 'video')
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('img')).not.toBeNull()
    expect(fixture.nativeElement.querySelector('video')).toBeNull()

    fixture.componentRef.setInput('tipoTrabajo', 'imagen')
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('img')).not.toBeNull()
  })

  it('muestra la etiqueta REEL si el destino activo es tipo_publicacion=reel', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('destinos', [destino({ tipo_publicacion: 'reel' })])
    fixture.componentRef.setInput('previewUrl', 'blob:fake')
    fixture.detectChanges()
    expect(fixture.nativeElement.textContent).toContain('REEL')
  })

  it('post normal de Facebook: caption antes del media, footer de 3 botones (Me gusta/Comentar/Compartir), sin etiqueta REEL', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('destinos', [destino({ plataforma: 'facebook', tipo_publicacion: 'post' })])
    fixture.componentRef.setInput('previewUrl', 'blob:fake')
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.phone__fb-header')).not.toBeNull()
    expect(fixture.nativeElement.querySelector('.phone__fb-actions')).not.toBeNull()
    expect(fixture.nativeElement.textContent).toContain('Me gusta')
    expect(fixture.nativeElement.textContent).toContain('Comentar')
    expect(fixture.nativeElement.textContent).toContain('Compartir')
    expect(fixture.nativeElement.querySelector('.phone__reel-tag')).toBeNull()
  })

  it('post normal de Instagram: header arriba + acciones en fila (layout propio, distinto del de Facebook)', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('destinos', [destino({ plataforma: 'instagram', tipo_publicacion: 'post' })])
    fixture.componentRef.setInput('previewUrl', 'blob:fake')
    fixture.detectChanges()
    fixture.componentInstance.pestana.set('instagram')
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.phone__post-header')).not.toBeNull()
    expect(fixture.nativeElement.querySelector('.phone__post-actions')).not.toBeNull()
    expect(fixture.nativeElement.querySelector('.phone__fb-header')).toBeNull()
    expect(fixture.nativeElement.querySelector('.phone__reel-tag')).toBeNull()
  })

  it('cambiar a la pestaña Instagram usa los íconos de Instagram (heart/send), no los de Facebook', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('destinos', [destino({ plataforma: 'facebook' }), destino({ _id: 'd2', plataforma: 'instagram' })])
    fixture.componentRef.setInput('previewUrl', 'blob:fake')
    fixture.detectChanges()

    expect(fixture.componentInstance.iconoLike()).toBe('thumbs-up')

    fixture.componentInstance.pestana.set('instagram')
    fixture.detectChanges()

    expect(fixture.componentInstance.iconoLike()).toBe('heart')
    expect(fixture.componentInstance.iconoCompartir()).toBe('send')
  })

  it('Instagram siempre muestra "repostear" como cuarto ícono (en Reel y en post normal) — Facebook siempre "guardar"', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('destinos', [
      destino({ plataforma: 'facebook' }),
      destino({ _id: 'd2', plataforma: 'instagram', tipo_publicacion: 'reel' }),
    ])
    fixture.componentRef.setInput('previewUrl', 'blob:fake')
    fixture.detectChanges()
    fixture.componentInstance.pestana.set('instagram')
    fixture.detectChanges()
    expect(fixture.componentInstance.iconoCuarto()).toBe('repeat')

    fixture.componentRef.setInput('destinos', [
      destino({ plataforma: 'facebook' }),
      destino({ _id: 'd2', plataforma: 'instagram', tipo_publicacion: 'post' }),
    ])
    fixture.detectChanges()
    expect(fixture.componentInstance.iconoCuarto()).toBe('repeat')

    fixture.componentInstance.pestana.set('facebook')
    fixture.detectChanges()
    expect(fixture.componentInstance.iconoCuarto()).toBe('bookmark')
  })

  it('post normal de Instagram: la fila de acciones tiene like/comentar/enviar/repostear a la izquierda y guardar separado a la derecha', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('destinos', [destino({ plataforma: 'instagram', tipo_publicacion: 'post' })])
    fixture.componentRef.setInput('previewUrl', 'blob:fake')
    fixture.detectChanges()
    fixture.componentInstance.pestana.set('instagram')
    fixture.detectChanges()

    const iconos = fixture.debugElement
      .queryAll((de) => de.name === 'app-icon' && !!de.nativeElement.closest('.phone__post-actions'))
      .map((de) => de.componentInstance.icon)
    expect(iconos).toEqual(['heart', 'message-circle', 'send', 'repeat', 'bookmark'])
  })

  it('el ícono de "público" (globo) solo aparece en la vista de Reel de Facebook, nunca en Instagram', () => {
    fixture.componentRef.setInput('render', render())
    fixture.componentRef.setInput('destinos', [
      destino({ plataforma: 'facebook', tipo_publicacion: 'reel' }),
      destino({ _id: 'd2', plataforma: 'instagram', tipo_publicacion: 'reel' }),
    ])
    fixture.componentRef.setInput('previewUrl', 'blob:fake')
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.phone__globe')).not.toBeNull()

    fixture.componentInstance.pestana.set('instagram')
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.phone__globe')).toBeNull()
  })
})
