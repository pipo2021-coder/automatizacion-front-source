import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Destino } from '@/app/types'
import { PlatformRow } from './platform-row'

describe('PlatformRow', () => {
  let fixture: ComponentFixture<PlatformRow>

  const destino = (overrides: Partial<Destino> = {}): Destino => ({
    _id: 'd1',
    render_id: 'r1',
    pagina_id: 'p1',
    plataforma: 'facebook',
    estado: 'borrador',
    incluido: true,
    tipo_publicacion: 'post',
    intentos: 0,
    caption: 'hola',
    hashtags: ['#a'],
    ...overrides,
  })

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PlatformRow] }).compileComponents()
    fixture = TestBed.createComponent(PlatformRow)
  })

  function setUp(destinoOverrides: Partial<Destino> = {}, tipoTrabajo: 'video' | 'imagen' = 'video') {
    fixture.componentRef.setInput('destino', destino(destinoOverrides))
    fixture.componentRef.setInput('tipoTrabajo', tipoTrabajo)
    fixture.detectChanges()
  }

  it('muestra el pill de estado correspondiente', () => {
    setUp({ estado: 'publicando' })
    expect(fixture.nativeElement.querySelector('.status-pill').textContent).toContain('Publicando')
  })

  it('en borrador muestra el botón Publicar, deshabilitado si incluido=false', () => {
    setUp({ estado: 'borrador', incluido: false })
    const boton = fixture.nativeElement.querySelector('button.btn-primary')
    expect(boton.textContent).toContain('Publicar')
    expect(boton.disabled).toBeTrue()
  })

  it('en borrador con incluido=true, click en Publicar emite publicar', () => {
    setUp({ estado: 'borrador', incluido: true })
    let emitido = false
    fixture.componentInstance.publicar.subscribe(() => (emitido = true))

    fixture.nativeElement.querySelector('button.btn-primary').click()
    expect(emitido).toBeTrue()
  })

  it('sin caption o sin hashtags, "Publicar" queda deshabilitado aunque esté incluido, con un title explicando por qué', () => {
    setUp({ estado: 'borrador', incluido: true, caption: '', hashtags: ['#a'] })
    let botonPublicar = fixture.nativeElement.querySelector('button.btn-primary')
    expect(botonPublicar.disabled).toBeTrue()
    expect(botonPublicar.title).toBe('Falta el caption')

    setUp({ estado: 'borrador', incluido: true, caption: '   ', hashtags: [] })
    botonPublicar = fixture.nativeElement.querySelector('button.btn-primary')
    expect(botonPublicar.disabled).toBeTrue()
    expect(botonPublicar.title).toBe('Falta el caption y al menos un hashtag')

    setUp({ estado: 'borrador', incluido: true, caption: 'hola', hashtags: [] })
    botonPublicar = fixture.nativeElement.querySelector('button.btn-primary')
    expect(botonPublicar.disabled).toBeTrue()
    expect(botonPublicar.title).toBe('Falta al menos un hashtag')
  })

  it('en error muestra Reintentar y el error-note con error_message', () => {
    setUp({ estado: 'error', error_message: 'token vencido' })
    expect(fixture.nativeElement.textContent).toContain('Reintentar')
    expect(fixture.nativeElement.querySelector('.error-note').textContent).toContain('token vencido')
  })

  it('click en Reintentar emite reintentar', () => {
    setUp({ estado: 'error', error_message: 'token vencido' })
    let emitido = false
    fixture.componentInstance.reintentar.subscribe(() => (emitido = true))

    fixture.nativeElement.querySelector('button.btn-outline-secondary').click()
    expect(emitido).toBeTrue()
  })

  it('en publicado muestra Eliminar; click emite eliminar', () => {
    setUp({ estado: 'publicado', external_post_id: 'abc' })
    let emitido = false
    fixture.componentInstance.eliminar.subscribe(() => (emitido = true))

    fixture.nativeElement.querySelector('button.btn-outline-danger').click()
    expect(emitido).toBeTrue()
  })

  it('en publicado con post_url, "Ver post" es un link real (no un stub muerto) que abre en pestaña nueva', () => {
    setUp({ estado: 'publicado', external_post_id: 'abc', post_url: 'https://www.facebook.com/reel/123456' })

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a.link-sm')
    expect(link).not.toBeNull()
    expect(link.getAttribute('href')).toBe('https://www.facebook.com/reel/123456')
    expect(link.target).toBe('_blank')
  })

  it('en publicado sin post_url, no muestra el link "Ver post"', () => {
    setUp({ estado: 'publicado', external_post_id: 'abc', post_url: undefined })

    expect(fixture.nativeElement.querySelector('a.link-sm')).toBeNull()
  })

  it('click en el toggle emite toggleIncluido solo si está en borrador y no procesando', () => {
    setUp({ estado: 'borrador' })
    let emitido = false
    fixture.componentInstance.toggleIncluido.subscribe(() => (emitido = true))

    fixture.nativeElement.querySelector('.toggle').click()
    expect(emitido).toBeTrue()
  })

  it('click en el toggle NO emite si el destino no está en borrador', () => {
    setUp({ estado: 'publicado' })
    let emitido = false
    fixture.componentInstance.toggleIncluido.subscribe(() => (emitido = true))

    fixture.nativeElement.querySelector('.toggle').click()
    expect(emitido).toBeFalse()
  })

  it('el botón Reel está deshabilitado si tipoTrabajo es imagen', () => {
    setUp({ estado: 'borrador' }, 'imagen')
    const botones = fixture.nativeElement.querySelectorAll('.segmented button')
    const reel = Array.from(botones).find((b: any) => b.textContent.trim() === 'Reel') as HTMLButtonElement
    expect(reel.disabled).toBeTrue()
  })

  it('click en Post del segmented emite cambiarTipo con "post"', () => {
    setUp({ estado: 'borrador', tipo_publicacion: 'reel' }, 'video')
    let recibido: string | undefined
    fixture.componentInstance.cambiarTipo.subscribe((v) => (recibido = v))

    const botones = fixture.nativeElement.querySelectorAll('.segmented button')
    const post = Array.from(botones).find((b: any) => b.textContent.trim() === 'Post') as HTMLButtonElement
    post.click()
    expect(recibido).toBe('post')
  })

  it('no muestra error-note si el estado no es error', () => {
    setUp({ estado: 'borrador' })
    expect(fixture.nativeElement.querySelector('.error-note')).toBeNull()
  })
})

describe('PlatformRow — programación', () => {
  let fixture: ComponentFixture<PlatformRow>
  const base: Destino = {
    _id: 'd1',
    render_id: 'r1',
    pagina_id: 'p1',
    plataforma: 'instagram',
    estado: 'borrador',
    incluido: true,
    tipo_publicacion: 'post',
    intentos: 0,
    caption: 'hola',
    hashtags: ['#a'],
  }
  const ahora = new Date('2026-09-23T14:00:00Z')

  function crear(d: Partial<Destino>) {
    TestBed.configureTestingModule({ imports: [PlatformRow] })
    fixture = TestBed.createComponent(PlatformRow)
    fixture.componentRef.setInput('destino', { ...base, ...d })
    fixture.componentRef.setInput('tipoTrabajo', 'video')
    fixture.componentRef.setInput('ahora', ahora)
    fixture.detectChanges()
    return fixture.nativeElement as HTMLElement
  }

  const botones = (el: HTMLElement) => Array.from(el.querySelectorAll('button')).map((b) => b.textContent!.trim())

  it('en borrador muestra Publicar y Programar', () => {
    const el = crear({})
    expect(botones(el)).toContain('Programar')
    expect(botones(el)).toContain('Publicar')
  })

  it('en programado muestra la hora y las 3 acciones', () => {
    const el = crear({ estado: 'programado', programado_para: '2026-09-23T16:15:00Z' })
    expect(el.textContent).toContain('12:15 · en 2 h 15 min')
    expect(botones(el)).toEqual(jasmine.arrayContaining(['Publicar ahora', 'Reprogramar', 'Cancelar']))
  })

  it('un programado sigue siendo editable en tipo, pero "incluido" se bloquea hasta cancelar', () => {
    const el = crear({ estado: 'programado', programado_para: '2026-09-23T16:15:00Z' })
    const post = Array.from(el.querySelectorAll('.segmented button'))[0] as HTMLButtonElement
    expect(post.disabled).toBeFalse()

    const toggle = el.querySelector('.toggle') as HTMLElement
    expect(toggle.classList.contains('disabled')).toBeTrue()
    expect(toggle.getAttribute('title')).toBe('Cancela la programación para excluirlo')

    const spy = jasmine.createSpy()
    fixture.componentInstance.toggleIncluido.subscribe(spy)
    toggle.click()
    expect(spy).not.toHaveBeenCalled()
  })

  it('emite programar al tocar Programar', () => {
    const el = crear({})
    const spy = jasmine.createSpy()
    fixture.componentInstance.programar.subscribe(spy)
    ;(Array.from(el.querySelectorAll('button')).find((b) => b.textContent!.includes('Programar')) as HTMLButtonElement).click()
    expect(spy).toHaveBeenCalled()
  })
})
