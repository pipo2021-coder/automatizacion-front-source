import { ComponentFixture, TestBed } from '@angular/core/testing'
import { TopBarPublicacion } from './top-bar-publicacion'

describe('TopBarPublicacion', () => {
  let fixture: ComponentFixture<TopBarPublicacion>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TopBarPublicacion] }).compileComponents()
    fixture = TestBed.createComponent(TopBarPublicacion)
    fixture.componentRef.setInput('totalPublicables', 3)
    fixture.componentRef.setInput('tipoTrabajo', 'video')
    fixture.detectChanges()
  })

  function botonTipo(texto: 'Post' | 'Reel'): HTMLButtonElement {
    const botones = Array.from(fixture.nativeElement.querySelectorAll('.segmented-global button')) as HTMLButtonElement[]
    return botones.find((b) => b.textContent?.trim() === texto)!
  }

  it('muestra "Publicar todo (N)" con el total de publicables', () => {
    expect(fixture.nativeElement.textContent).toContain('Publicar todo (3)')
  })

  it('deshabilita "Publicar todo" si totalPublicables es 0', () => {
    fixture.componentRef.setInput('totalPublicables', 0)
    fixture.detectChanges()
    const botones = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    const boton = botones.find((b) => b.textContent?.includes('Publicar todo'))!
    expect(boton.disabled).toBeTrue()
  })

  it('click en "Publicar todo" emite publicarTodo', () => {
    let emitido = false
    fixture.componentInstance.publicarTodo.subscribe(() => (emitido = true))
    const botones = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    botones.find((b) => b.textContent?.includes('Publicar todo'))!.click()
    expect(emitido).toBeTrue()
  })

  it('escribir en el caption compartido emite cambioCompartido en vivo, sin necesitar un botón', () => {
    let recibido: { caption: string; hashtags: string[] } | undefined
    fixture.componentInstance.cambioCompartido.subscribe((v) => (recibido = v))

    fixture.componentInstance.onCambiarCaption('caption compartido')

    expect(recibido).toEqual({ caption: 'caption compartido', hashtags: [] })
  })

  it('escribir en los hashtags compartidos emite cambioCompartido con el array recibido de HashtagsInput', () => {
    fixture.componentInstance.captionCompartido.set('caption compartido')
    let recibido: { caption: string; hashtags: string[] } | undefined
    fixture.componentInstance.cambioCompartido.subscribe((v) => (recibido = v))

    fixture.componentInstance.onCambiarHashtags(['#a', '#b'])

    expect(recibido).toEqual({ caption: 'caption compartido', hashtags: ['#a', '#b'] })
  })

  it('"Generar captions" emite sin tono por defecto (informal)', () => {
    fixture.componentInstance.captionCompartido.set('caption compartido')
    let recibido: { caption: string; hashtags: string[]; tono?: 'serio' | 'informal' } | undefined
    fixture.componentInstance.generarCaptions.subscribe((v) => (recibido = v))

    fixture.componentInstance.onGenerarCaptions()

    expect(recibido).toEqual({ caption: 'caption compartido', hashtags: [], tono: undefined })
  })

  it('"Generar captions" emite tono: "serio" cuando se elige ese toggle', () => {
    fixture.componentInstance.captionCompartido.set('caption compartido')
    fixture.componentInstance.tono.set('serio')
    let recibido: { caption: string; hashtags: string[]; tono?: 'serio' | 'informal' } | undefined
    fixture.componentInstance.generarCaptions.subscribe((v) => (recibido = v))

    fixture.componentInstance.onGenerarCaptions()

    expect(recibido).toEqual({ caption: 'caption compartido', hashtags: [], tono: 'serio' })
  })

  it('no muestra ningún botón "Aplicar a todos" — el caption compartido se aplica en vivo', () => {
    const botones = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    expect(botones.some((b) => b.textContent?.includes('Aplicar a todos'))).toBeFalse()
  })

  it('click en "Post" del control global emite cambioTipoGlobal con "post"', () => {
    let recibido: 'post' | 'reel' | undefined
    fixture.componentInstance.cambioTipoGlobal.subscribe((v) => (recibido = v))
    botonTipo('Post').click()
    expect(recibido).toBe('post')
  })

  it('click en "Reel" del control global emite cambioTipoGlobal con "reel" en un trabajo de video', () => {
    let recibido: 'post' | 'reel' | undefined
    fixture.componentInstance.cambioTipoGlobal.subscribe((v) => (recibido = v))
    botonTipo('Reel').click()
    expect(recibido).toBe('reel')
  })

  it('en un trabajo de imagen, "Reel" global queda deshabilitado y no emite', () => {
    fixture.componentRef.setInput('tipoTrabajo', 'imagen')
    fixture.detectChanges()
    let emitido = false
    fixture.componentInstance.cambioTipoGlobal.subscribe(() => (emitido = true))
    const reel = botonTipo('Reel')
    expect(reel.disabled).toBeTrue()
    reel.click()
    expect(emitido).toBeFalse()
  })

  it('prende el botón que corresponde a tipoGlobalActual y ninguno si es "mixto"', () => {
    fixture.componentRef.setInput('tipoGlobalActual', 'reel')
    fixture.detectChanges()
    expect(botonTipo('Reel').classList).toContain('active')
    expect(botonTipo('Post').classList).not.toContain('active')

    fixture.componentRef.setInput('tipoGlobalActual', 'mixto')
    fixture.detectChanges()
    expect(botonTipo('Post').classList).not.toContain('active')
    expect(botonTipo('Reel').classList).not.toContain('active')
  })

  it('muestra spinner cuando publicandoTodo es true', () => {
    fixture.componentRef.setInput('publicandoTodo', true)
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelectorAll('.spinner-border').length).toBe(1)
  })

  it('no muestra la barra de progreso de publicación si progresoTotal es 0', () => {
    expect(fixture.nativeElement.querySelector('.progress-track')).toBeNull()
  })

  it('muestra la barra de progreso con el ancho y el texto "completados/total" cuando hay algo en curso', () => {
    fixture.componentRef.setInput('progresoCompletados', 1)
    fixture.componentRef.setInput('progresoTotal', 5)
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('1/5')
    const fill = fixture.nativeElement.querySelector('.progress-fill') as HTMLElement
    expect(fill.style.width).toBe('20%')
  })

  function botonCancelarProgramacion(): HTMLButtonElement | null {
    const botones = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    return botones.find((b) => b.textContent?.includes('Cancelar programación')) ?? null
  }

  it('"Cancelar programación" se deshabilita mientras cancelandoProgramacion es true (guarda contra doble click)', () => {
    fixture.componentRef.setInput('hayProgramados', true)
    fixture.detectChanges()
    expect(botonCancelarProgramacion()!.disabled).toBeFalse()

    fixture.componentRef.setInput('cancelandoProgramacion', true)
    fixture.detectChanges()
    expect(botonCancelarProgramacion()!.disabled).toBeTrue()
  })
})
