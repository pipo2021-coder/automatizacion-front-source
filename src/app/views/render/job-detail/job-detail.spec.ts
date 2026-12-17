import { ComponentFixture, TestBed } from '@angular/core/testing'
import { signal } from '@angular/core'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router'
import { Subject, of } from 'rxjs'
import { environment } from '@/environments/environment'
import { Destino, EstadoConexionSocket, Pagina, RenderJob, TrabajoConRenders } from '@/app/types'
import { RenderWebsocketService } from '@core/services/websocket.service'
import { JobDetail } from './job-detail'

describe('JobDetail', () => {
  let component: JobDetail
  let fixture: ComponentFixture<JobDetail>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JobDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: 'test-id' }) },
            paramMap: of(convertToParamMap({ id: 'test-id' })),
          },
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(JobDetail)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  afterEach(() => {
    component.ngOnDestroy()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('pasa los renders y el mapa de páginas al PublishWidget', () => {
    const httpMock = TestBed.inject(HttpTestingController)

    const paginas: Pagina[] = [
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ]
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush(paginas)

    const trabajoConRenders: TrabajoConRenders = {
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '2026-07-07T00:00:00.000Z',
        updatedAt: '2026-07-07T00:00:00.000Z',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }],
    }
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush(trabajoConRenders)
    fixture.detectChanges()

    const widget = fixture.nativeElement.querySelector('app-publish-widget')
    expect(widget).not.toBeNull()
    expect(fixture.nativeElement.textContent).toContain('1 video aceptado para publicar')
  })

  it('conteoPorPestana cuenta los renders por estado, agrupando descartado→descartados y guardado→borradores', () => {
    component.loading.set(false)
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1', 'p2', 'p3', 'p4'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p2', estado: 'aceptado', createdAt: '', updatedAt: '' },
        { _id: 'r3', trabajo_id: 'test-id', pagina_id: 'p3', estado: 'descartado', createdAt: '', updatedAt: '' },
        { _id: 'r4', trabajo_id: 'test-id', pagina_id: 'p4', estado: 'guardado', createdAt: '', updatedAt: '' },
      ],
    })

    const conteo = component.conteoPorPestana()

    expect(conteo).toEqual({ todos: 4, aceptados: 2, descartados: 1, borradores: 1 })
  })

  it('conteoPorPestana devuelve todo en 0 sin trabajo cargado', () => {
    expect(component.conteoPorPestana()).toEqual({ todos: 0, aceptados: 0, descartados: 0, borradores: 0 })
  })

  it('header: muestra el badge de estado_general y la barra de progreso con el ancho correcto', () => {
    component.loading.set(false)
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'desc',
        paginas_ids: ['p1', 'p2'],
        estado_general: 'procesando',
        createdAt: '2026-07-07T00:00:00.000Z',
        updatedAt: '',
      },
      renders: [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p2', estado: 'renderizando', createdAt: '', updatedAt: '' },
      ],
    })
    fixture.detectChanges()

    const badge = fixture.nativeElement.querySelector('.card-header .badge')
    expect(badge.textContent).toContain('procesando')

    const progressBar = fixture.nativeElement.querySelector('.progress-fill')
    expect(progressBar.style.width).toBe('50%')
  })

  it('toolbar: cada botón del filtro muestra el conteo correcto de conteoPorPestana', () => {
    component.loading.set(false)
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1', 'p2', 'p3'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p2', estado: 'descartado', createdAt: '', updatedAt: '' },
        { _id: 'r3', trabajo_id: 'test-id', pagina_id: 'p3', estado: 'guardado', createdAt: '', updatedAt: '' },
      ],
    })
    fixture.detectChanges()

    const segmentado = fixture.nativeElement.querySelector('.pestana-segmented')
    const botones = segmentado.querySelectorAll('button')
    expect(botones[0].textContent).toContain('Todos')
    expect(botones[0].querySelector('.count').textContent.trim()).toBe('3')
    expect(botones[1].textContent).toContain('Aceptados')
    expect(botones[1].querySelector('.count').textContent.trim()).toBe('1')
    expect(botones[2].textContent).toContain('Descartados')
    expect(botones[2].querySelector('.count').textContent.trim()).toBe('1')
    expect(botones[3].textContent).toContain('Borradores')
    expect(botones[3].querySelector('.count').textContent.trim()).toBe('1')
  })

  it('toolbar: los botones de acciones masivas quedan agrupados en un btn-group', () => {
    component.loading.set(false)
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' }],
    })
    fixture.detectChanges()

    const grupo = fixture.nativeElement.querySelector('.btn-group[aria-label="Acciones masivas"]')
    expect(grupo).not.toBeNull()
    expect(grupo.querySelectorAll('button').length).toBe(3)
  })

  it('render card: el borde refleja el estado de decisión (aceptado→success, guardado→info, otros→neutro)', () => {
    component.loading.set(false)
    component.paginasPorId.set(
      new Map([
        ['p1', { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' }],
        ['p2', { _id: 'p2', nombre: 'Página 2', fb_page_id: 'fb2', ig_business_id: 'ig2', overlay_formats: [], font_path: '', font_color: '' }],
        ['p3', { _id: 'p3', nombre: 'Página 3', fb_page_id: 'fb3', ig_business_id: 'ig3', overlay_formats: [], font_path: '', font_color: '' }],
      ])
    )
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1', 'p2', 'p3'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p2', estado: 'guardado', createdAt: '', updatedAt: '' },
        { _id: 'r3', trabajo_id: 'test-id', pagina_id: 'p3', estado: 'listo', createdAt: '', updatedAt: '' },
      ],
    })
    fixture.detectChanges()

    const cards = fixture.nativeElement.querySelectorAll('.render-card')
    expect(cards[0].classList.contains('border-success')).toBe(true)
    expect(cards[1].classList.contains('border-info')).toBe(true)
    expect(cards[2].classList.contains('border')).toBe(true)
    expect(cards[2].classList.contains('border-success')).toBe(false)
    expect(cards[2].classList.contains('border-info')).toBe(false)
  })

  it('render card: la caja de preview arranca en 1/1 (neutro) antes de conocer las dimensiones reales', () => {
    component.loading.set(false)
    component.paginasPorId.set(
      new Map([['p1', { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' }]])
    )
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' }],
    })
    fixture.detectChanges()

    const box = fixture.nativeElement.querySelector('.render-preview-box')
    expect(box.style.aspectRatio).toBe('1 / 1')
  })

  it('render card: la caja de preview toma el aspect-ratio real una vez que el thumbnail cargó', () => {
    component.loading.set(false)
    component.paginasPorId.set(
      new Map([['p1', { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' }]])
    )
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' }],
    })
    fixture.detectChanges()

    component.onThumbnailLoad('r1', { target: { naturalWidth: 720, naturalHeight: 1280 } } as unknown as Event)
    fixture.detectChanges()

    const box = fixture.nativeElement.querySelector('.render-preview-box')
    expect(box.style.aspectRatio).toBe('720 / 1280')
  })

  it('categoriaFormato: clasifica horizontal/cuadrado/vertical según el ratio real, y cuadrado como neutro sin dimensiones', () => {
    expect(component.categoriaFormato('sin-dimensiones')).toBe('cuadrado')

    component.onThumbnailLoad('r-horizontal', { target: { naturalWidth: 1920, naturalHeight: 1080 } } as unknown as Event)
    expect(component.categoriaFormato('r-horizontal')).toBe('horizontal')

    component.onThumbnailLoad('r-cuadrado', { target: { naturalWidth: 1080, naturalHeight: 1080 } } as unknown as Event)
    expect(component.categoriaFormato('r-cuadrado')).toBe('cuadrado')

    component.onThumbnailLoad('r-vertical', { target: { naturalWidth: 1080, naturalHeight: 1920 } } as unknown as Event)
    expect(component.categoriaFormato('r-vertical')).toBe('vertical')
  })

  it('render card: la caja de preview usa la clase de alto correspondiente a su categoría de formato', () => {
    component.loading.set(false)
    component.paginasPorId.set(
      new Map([['p1', { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' }]])
    )
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' }],
    })
    fixture.detectChanges()

    const box = fixture.nativeElement.querySelector('.render-preview-box')
    expect(box.classList.contains('render-preview-box--cuadrado')).toBe(true)

    component.onThumbnailLoad('r1', { target: { naturalWidth: 1920, naturalHeight: 1080 } } as unknown as Event)
    fixture.detectChanges()

    expect(box.classList.contains('render-preview-box--horizontal')).toBe(true)
    expect(box.classList.contains('render-preview-box--cuadrado')).toBe(false)
  })

  it('render card: el chip de página y el badge de estado están en el card-body bajo la imagen', () => {
    component.loading.set(false)
    component.paginasPorId.set(
      new Map([['p1', { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' }]])
    )
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' }],
    })
    fixture.detectChanges()

    const card = fixture.nativeElement.querySelector('.render-card')
    expect(card.querySelector('.pagina-chip')).not.toBeNull()
    expect(card.querySelector('.render-card__badge')).not.toBeNull()
  })

  it('render card: los botones de decisión aparecen como footer fuera del card-body cuando el render es decidible', () => {
    component.loading.set(false)
    component.paginasPorId.set(
      new Map([['p1', { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' }]])
    )
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' }],
    })
    fixture.detectChanges()

    const card = fixture.nativeElement.querySelector('.render-card')
    const footerButtons = card.querySelector(':scope > .render-card__footer')
    expect(footerButtons).not.toBeNull()
    const cardBody = card.querySelector('.card-body')
    expect(cardBody.querySelector('.render-card__footer')).toBeNull()
  })

  it('estaPublicado: true si algún Destino de ese render está en estado publicado', () => {
    const destino: Destino = {
      _id: 'd1',
      render_id: 'r1',
      pagina_id: 'p1',
      plataforma: 'facebook',
      estado: 'publicado',
      incluido: true,
      tipo_publicacion: 'post',
      intentos: 1,
      caption: '',
      hashtags: [],
    }
    component.destinos.set([destino])

    expect(component.estaPublicado('r1')).toBe(true)
    expect(component.estaPublicado('r2')).toBe(false)
  })

  it('render card: un render publicado congela aceptar/descartar/guardar y muestra "Ver publicación" en su lugar, sin tocar Descargar', () => {
    component.loading.set(false)
    component.paginasPorId.set(
      new Map([['p1', { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' }]])
    )
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }],
    })
    component.destinos.set([
      {
        _id: 'd1',
        render_id: 'r1',
        pagina_id: 'p1',
        plataforma: 'facebook',
        estado: 'publicado',
        incluido: true,
        tipo_publicacion: 'post',
        intentos: 1,
        caption: '',
        hashtags: [],
      },
    ])
    fixture.detectChanges()

    const footer = fixture.nativeElement.querySelector('.render-card__footer')
    expect(footer.querySelector('[title="Aceptar"]')).toBeNull()
    expect(footer.querySelector('[title="Descartar"]')).toBeNull()
    expect(footer.querySelector('[title="Guardar"]')).toBeNull()

    const link = footer.querySelector('[title="Ver publicación"]')
    expect(link).not.toBeNull()
    expect(link.getAttribute('href')).toBe('/trabajos/test-id/publicar')

    expect(footer.querySelector('[title="Descargar"]')).not.toBeNull()
  })

  it('render card: un render con Destino programado congela aceptar/descartar/guardar y explica que hay que cancelar en Publicar', () => {
    component.loading.set(false)
    component.paginasPorId.set(
      new Map([['p1', { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' }]])
    )
    component.data.set({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }],
    })
    component.destinos.set([
      {
        _id: 'd1',
        render_id: 'r1',
        pagina_id: 'p1',
        plataforma: 'facebook',
        estado: 'programado',
        incluido: true,
        tipo_publicacion: 'post',
        intentos: 0,
        caption: '',
        hashtags: [],
      },
    ])
    fixture.detectChanges()

    const footer = fixture.nativeElement.querySelector('.render-card__footer')
    expect(footer.querySelector('[title="Aceptar"]')).toBeNull()
    expect(footer.querySelector('[title="Descartar"]')).toBeNull()
    expect(footer.querySelector('[title="Guardar"]')).toBeNull()

    const link = footer.querySelector('[title="Tiene publicaciones programadas — cancélalas en Publicar para decidir de nuevo"]')
    expect(link).not.toBeNull()
    expect(link.getAttribute('href')).toBe('/trabajos/test-id/publicar')

    expect(footer.querySelector('[title="Descargar"]')).not.toBeNull()
  })

  it('descargarRender pide GET /renders/:id/descargar (no /preview)', () => {
    const httpMock = TestBed.inject(HttpTestingController)

    component.descargarRender('r1', 'output.mp4')

    const req = httpMock.expectOne(`${environment.apiUrl}/renders/r1/descargar`)
    expect(req.request.method).toBe('GET')
    req.flush(new Blob(['x']))
  })

  it('descargarTodos pide GET /trabajos/:id/descargar-todos (un solo request, no uno por render)', () => {
    const httpMock = TestBed.inject(HttpTestingController)

    component.descargarTodos()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/descargar-todos`)
    expect(req.request.method).toBe('GET')
    req.flush(new Blob(['x']))
  })

  it('con modo "directo", no muestra los botones de decisión y sí el estado de publicación por red', () => {
    const httpMock = TestBed.inject(HttpTestingController)

    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])

    const trabajoConRenders: TrabajoConRenders = {
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '2026-07-13T00:00:00.000Z',
        updatedAt: '2026-07-13T00:00:00.000Z',
        modo: 'directo',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }],
    }
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush(trabajoConRenders)

    const destino: Destino = {
      _id: 'd1',
      render_id: 'r1',
      pagina_id: 'p1',
      plataforma: 'facebook',
      estado: 'publicando',
      incluido: true,
      tipo_publicacion: 'reel',
      intentos: 0,
      caption: 'hola',
      hashtags: ['#a'],
    }
    component.destinos.set([destino])
    fixture.detectChanges()

    const botonesDecision = fixture.nativeElement.querySelectorAll('.render-card__footer button[title="Aceptar"]')
    expect(botonesDecision.length).toBe(0)

    const estadoTexto = fixture.nativeElement.textContent
    expect(estadoTexto).toContain('publicando')
  })

  it('con modo "directo", no muestra el widget flotante de publicación (ya se publicó automáticamente)', () => {
    const httpMock = TestBed.inject(HttpTestingController)

    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])

    const trabajoConRenders: TrabajoConRenders = {
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        createdAt: '2026-07-13T00:00:00.000Z',
        updatedAt: '2026-07-13T00:00:00.000Z',
        modo: 'directo',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }],
    }
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush(trabajoConRenders)
    fixture.detectChanges()

    const widget = fixture.nativeElement.querySelector('app-publish-widget')
    expect(widget).toBeNull()
  })

  it('actualiza destinos en vivo al recibir un evento de publicacionActualizada', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
        modo: 'directo',
      },
      renders: [],
    })

    component.destinos.set([
      { _id: 'd1', render_id: 'r1', pagina_id: 'p1', plataforma: 'facebook', estado: 'pendiente', incluido: true, tipo_publicacion: 'reel', intentos: 0, caption: '', hashtags: [] },
    ])

    ;(component as any).onEventoWsPublicacion({ trabajoId: 'test-id', destinoId: 'd1', estado: 'publicado' })

    expect(component.destinos()[0].estado).toBe('publicado')
  })

  it('onEventoWsPublicacion: set programado_para cuando evento es programado, limpia cuando cambia a otro estado', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
        modo: 'directo',
      },
      renders: [],
    })

    component.destinos.set([
      { _id: 'd1', render_id: 'r1', pagina_id: 'p1', plataforma: 'facebook', estado: 'borrador', incluido: true, tipo_publicacion: 'reel', intentos: 0, caption: '', hashtags: [] },
    ])

    // Evento: cambio a programado con programadoPara
    ;(component as any).onEventoWsPublicacion({
      trabajoId: 'test-id',
      destinoId: 'd1',
      estado: 'programado',
      programadoPara: '2026-09-25T14:30:00Z',
    })

    expect(component.destinos()[0].estado).toBe('programado')
    expect(component.destinos()[0].programado_para).toBe('2026-09-25T14:30:00Z')

    // Evento: vuelve a borrador
    ;(component as any).onEventoWsPublicacion({ trabajoId: 'test-id', destinoId: 'd1', estado: 'borrador' })

    expect(component.destinos()[0].estado).toBe('borrador')
    expect(component.destinos()[0].programado_para).toBeUndefined()
  })

  it('reintentarDestino() llama a DestinosService.reintentar() y actualiza el destino con la respuesta', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
        modo: 'directo',
      },
      renders: [],
    })

    const destinoEnError: Destino = {
      _id: 'd1',
      render_id: 'r1',
      pagina_id: 'p1',
      plataforma: 'facebook',
      estado: 'error',
      incluido: true,
      tipo_publicacion: 'reel',
      intentos: 1,
      error_message: 'Token vencido',
      caption: '',
      hashtags: [],
    }
    component.destinos.set([destinoEnError])

    component.reintentarDestino('d1')
    expect(component.estaReintentando('d1')).toBe(true)

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1/reintentar`)
    expect(req.request.method).toBe('POST')
    req.flush({ ...destinoEnError, estado: 'pendiente', error_message: undefined })

    expect(component.estaReintentando('d1')).toBe(false)
    expect(component.destinos()[0].estado).toBe('pendiente')
  })

  it('reintentarDestino() limpia el estado de reintentando si la llamada falla', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
        modo: 'directo',
      },
      renders: [],
    })

    const destinoEnError: Destino = {
      _id: 'd1',
      render_id: 'r1',
      pagina_id: 'p1',
      plataforma: 'facebook',
      estado: 'error',
      incluido: true,
      tipo_publicacion: 'reel',
      intentos: 1,
      error_message: 'Token vencido',
      caption: '',
      hashtags: [],
    }
    component.destinos.set([destinoEnError])

    component.reintentarDestino('d1')
    expect(component.estaReintentando('d1')).toBe(true)

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1/reintentar`)
    expect(req.request.method).toBe('POST')
    req.flush({ message: 'fail' }, { status: 500, statusText: 'Internal Server Error' })

    expect(component.estaReintentando('d1')).toBe(false)
    expect(component.destinos()[0].estado).toBe('error')
  })

  it('toolbar: para modo directo, oculta Aceptar/Guardar todo pero deja Descargar todo visible', () => {
    const httpMock = TestBed.inject(HttpTestingController)

    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])

    const trabajoConRenders: TrabajoConRenders = {
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '2026-07-13T00:00:00.000Z',
        updatedAt: '2026-07-13T00:00:00.000Z',
        modo: 'directo',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }],
    }
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush(trabajoConRenders)
    fixture.detectChanges()

    const grupo = fixture.nativeElement.querySelector('.btn-group[aria-label="Acciones masivas"]')
    expect(grupo).not.toBeNull()

    // Aceptar todo y Guardar todo no deben estar presentes
    const aceptarTodo = grupo.querySelector('button:has(app-icon[icon="check-check"])')
    const guardarTodo = grupo.querySelector('button:has(app-icon[icon="bookmark"])')
    expect(aceptarTodo).toBeNull()
    expect(guardarTodo).toBeNull()

    // Descargar todo sí debe estar presente
    const descargarTodo = grupo.querySelector('button:has(app-icon[icon="download"])')
    expect(descargarTodo).not.toBeNull()
    expect(descargarTodo.textContent).toContain('Descargar todo')
  })

  it('muestra el spinner de "generando_textos" y no la grilla de renders', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'generando_textos',
        createdAt: '',
        updatedAt: '',
      },
      renders: [],
    })
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('Generando título y bajada con IA')
    expect(fixture.nativeElement.querySelector('.renders-grid')).toBeNull()
  })

  it('muestra error_mensaje y un botón para crear de nuevo cuando estado_general es error_generando_textos', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'error_generando_textos',
        error_mensaje: 'OpenAI no respondió a tiempo',
        createdAt: '',
        updatedAt: '',
      },
      renders: [],
    })
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('OpenAI no respondió a tiempo')
    const boton = fixture.nativeElement.querySelector('a[href="/render/nuevo"]')
    expect(boton).not.toBeNull()
  })

  it('muestra el mensaje de "sin renders" cuando el trabajo queda completo con 0 renders', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        createdAt: '',
        updatedAt: '',
      },
      renders: [],
    })
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('No se pudo generar ningún render para este trabajo')
  })

  it('muestra 1 sola card por página con franja de redes cuando modo es linea_grafica y hay 2 renders', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        modo: 'linea_grafica',
        createdAt: '',
        updatedAt: '',
      },
      renders: [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', plataforma: 'facebook', titulo: 'Título FB', subtitulo: 'Bajada FB', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', plataforma: 'instagram', titulo: 'Título IG', subtitulo: 'Bajada IG', createdAt: '', updatedAt: '' },
      ],
    })
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelectorAll('.pagina-grupo-header').length).toBe(0)

    const tarjetas = fixture.nativeElement.querySelectorAll('.render-card')
    expect(tarjetas.length).toBe(1)

    const botonesRed = fixture.nativeElement.querySelectorAll('.render-card__red-btn')
    expect(botonesRed.length).toBe(2)

    // Por defecto se muestra la primera red (orden de aparición: facebook)
    expect(fixture.nativeElement.textContent).toContain('Título FB')
    expect(fixture.nativeElement.textContent).toContain('Bajada FB')
    expect(fixture.nativeElement.textContent).not.toContain('Título IG')

    // Alternar a la segunda red cambia lo que se muestra
    botonesRed[1].click()
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('Título IG')
    expect(fixture.nativeElement.textContent).toContain('Bajada IG')
    expect(fixture.nativeElement.textContent).not.toContain('Título FB')
  })

  it('no muestra franja de redes cuando la página solo tiene 1 render (modo linea_grafica)', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        modo: 'linea_grafica',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', plataforma: 'facebook', createdAt: '', updatedAt: '' }],
    })
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelectorAll('.render-card').length).toBe(1)
    expect(fixture.nativeElement.querySelectorAll('.render-card__red-btn').length).toBe(0)
    expect(fixture.nativeElement.querySelector('.render-card__redes')).toBeNull()
  })

  it('modo directo no muestra franja de redes aunque haya 2 renders de la misma página', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        modo: 'directo',
        createdAt: '',
        updatedAt: '',
      },
      renders: [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
      ],
    })
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelectorAll('.render-card__redes').length).toBe(0)
    expect(fixture.nativeElement.querySelectorAll('.render-card').length).toBe(2)
  })

  it('onEventoWs pide el trabajo completo cuando el render del evento todavía no existe localmente (creado después de generando_textos)', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'generando_textos',
        createdAt: '',
        updatedAt: '',
      },
      renders: [],
    })
    fixture.detectChanges()

    ;(component as any).onEventoWs({ trabajoId: 'test-id', renderId: 'r-nuevo', estado: 'renderizando' })

    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r-nuevo', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'renderizando', createdAt: '', updatedAt: '' }],
    })

    expect(component.data()?.trabajo.estado_general).toBe('procesando')
    expect(component.data()?.renders.length).toBe(1)
  })

  it('sigue sondeando mientras estado_general es generando_textos aunque el socket ya esté conectado', () => {
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [JobDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: 'test-id' }) },
            paramMap: of(convertToParamMap({ id: 'test-id' })),
          },
        },
        {
          provide: RenderWebsocketService,
          useValue: {
            estadoConexion: () => signal<EstadoConexionSocket>('conectado'),
            conectar: () => {},
            desconectar: () => {},
            eventos: () => new Subject<unknown>().asObservable(),
            eventosPublicacion: () => new Subject<unknown>().asObservable(),
          },
        },
      ],
    }).compileComponents()

    const localFixture = TestBed.createComponent(JobDetail)
    const localComponent = localFixture.componentInstance
    localFixture.detectChanges()

    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'generando_textos',
        createdAt: '',
        updatedAt: '',
      },
      renders: [],
    })
    localFixture.detectChanges()

    expect(localComponent.poleando()).toBe(true)

    localComponent.ngOnDestroy()
  })

  it('redActivaDe: devuelve el primer render del grupo si no hay selección todavía', () => {
    const grupo = {
      paginaId: 'p1',
      renders: [
        { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
        { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
      ],
    }

    expect(component.redActivaDe(grupo)._id).toBe('r1')
  })

  it('redActivaDe: devuelve el render elegido después de seleccionarRed', () => {
    const grupo = {
      paginaId: 'p1',
      renders: [
        { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
        { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
      ],
    }

    component.seleccionarRed('p1', 'r2')

    expect(component.redActivaDe(grupo)._id).toBe('r2')
  })

  it('grupoTieneError: true solo si el estado del render es error', () => {
    expect(component.grupoTieneError({ _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'error', createdAt: '', updatedAt: '' } as RenderJob)).toBe(true)
    expect(component.grupoTieneError({ _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob)).toBe(false)
  })

  it('grupoListoParaDecidir: false si algún render está pendiente o renderizando', () => {
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'renderizando', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    expect(component.grupoListoParaDecidir(renders)).toBe(false)
  })

  it('grupoListoParaDecidir: true cuando todos llegaron a un estado terminal (incluido error)', () => {
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'error', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    expect(component.grupoListoParaDecidir(renders)).toBe(true)
  })

  it('grupoTienePublicables: false si todos los renders del grupo están en error', () => {
    const renders = [{ _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'error', createdAt: '', updatedAt: '' } as RenderJob]

    expect(component.grupoTienePublicables(renders)).toBe(false)
  })

  it('grupoTienePublicables: true si al menos un render es decidible', () => {
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'error', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    expect(component.grupoTienePublicables(renders)).toBe(true)
  })

  it('grupoTotalmentePublicado: true solo si TODOS los renders decidibles del grupo ya están publicados', () => {
    component.destinos.set([
      { _id: 'd1', render_id: 'r1', pagina_id: 'p1', plataforma: 'facebook', estado: 'publicado', incluido: true, tipo_publicacion: 'reel', intentos: 0, caption: '', hashtags: [] },
    ])
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    expect(component.grupoTotalmentePublicado(renders)).toBe(false)

    component.destinos.update((actual) => [
      ...actual,
      { _id: 'd2', render_id: 'r2', pagina_id: 'p1', plataforma: 'instagram', estado: 'publicado', incluido: true, tipo_publicacion: 'reel', intentos: 0, caption: '', hashtags: [] },
    ])

    expect(component.grupoTotalmentePublicado(renders)).toBe(true)
  })

  it('grupoTotalmentePublicado: false si no hay ningún render decidible en el grupo', () => {
    const renders = [{ _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'error', createdAt: '', updatedAt: '' } as RenderJob]

    expect(component.grupoTotalmentePublicado(renders)).toBe(false)
  })

  it('tieneDestinoProgramado: true si algún Destino de ese render está en estado programado', () => {
    const destino: Destino = {
      _id: 'd1',
      render_id: 'r1',
      pagina_id: 'p1',
      plataforma: 'facebook',
      estado: 'programado',
      incluido: true,
      tipo_publicacion: 'post',
      intentos: 0,
      caption: '',
      hashtags: [],
    }
    component.destinos.set([destino])

    expect(component.tieneDestinoProgramado('r1')).toBe(true)
    expect(component.tieneDestinoProgramado('r2')).toBe(false)
  })

  it('grupoTieneProgramados: true si algún render decidible del grupo tiene un Destino programado', () => {
    component.destinos.set([
      { _id: 'd1', render_id: 'r2', pagina_id: 'p1', plataforma: 'facebook', estado: 'programado', incluido: true, tipo_publicacion: 'reel', intentos: 0, caption: '', hashtags: [] },
    ])
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    expect(component.grupoTieneProgramados(renders)).toBe(true)
  })

  it('grupoTieneProgramados: false si ningún render decidible tiene destino programado', () => {
    const renders = [{ _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob]

    expect(component.grupoTieneProgramados(renders)).toBe(false)
  })

  it('grupoErrorDecision: devuelve el primer error encontrado entre los renders del grupo', () => {
    component.decisionErrors.set({ r2: 'No se pudo guardar la decisión. Vuelve a intentarlo.' })
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    expect(component.grupoErrorDecision(renders)).toBe('No se pudo guardar la decisión. Vuelve a intentarlo.')
  })

  it('grupoErrorDecision: null si ningún render del grupo tiene error', () => {
    const renders = [{ _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob]

    expect(component.grupoErrorDecision(renders)).toBeNull()
  })

  it('grupoEstaDecidiendo: true si algún render del grupo está decidiendo', () => {
    component.decidiendoIds.set(new Set(['r2']))
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    expect(component.grupoEstaDecidiendo(renders)).toBe(true)
  })

  it('decidirGrupo: decide solo los renders decidibles y no publicados del grupo, ignora error y ya publicados', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    component.destinos.set([
      { _id: 'd1', render_id: 'r1', pagina_id: 'p1', plataforma: 'facebook', estado: 'publicado', incluido: true, tipo_publicacion: 'reel', intentos: 0, caption: '', hashtags: [] },
    ])
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r3', trabajo_id: 't', pagina_id: 'p1', estado: 'error', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    component.decidirGrupo(renders, 'aceptado')

    const req = httpMock.expectOne(`${environment.apiUrl}/renders/r2`)
    expect(req.request.method).toBe('PATCH')
    expect(req.request.body).toEqual({ estado: 'aceptado' })
    req.flush({ ...renders[1], estado: 'aceptado' })

    httpMock.expectNone(`${environment.apiUrl}/renders/r1`)
    httpMock.expectNone(`${environment.apiUrl}/renders/r3`)
  })

  it('decidirGrupo: ignora también los renders con un Destino programado', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    component.destinos.set([
      { _id: 'd1', render_id: 'r1', pagina_id: 'p1', plataforma: 'facebook', estado: 'programado', incluido: true, tipo_publicacion: 'reel', intentos: 0, caption: '', hashtags: [] },
    ])
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    component.decidirGrupo(renders, 'descartado')

    const req = httpMock.expectOne(`${environment.apiUrl}/renders/r2`)
    expect(req.request.method).toBe('PATCH')
    req.flush({ ...renders[1], estado: 'descartado' })

    httpMock.expectNone(`${environment.apiUrl}/renders/r1`)
  })

  it('descargarGrupo: descarga cada render del grupo que tenga output_path', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    const renders = [
      { _id: 'r1', trabajo_id: 't', pagina_id: 'p1', estado: 'aceptado', output_path: 'a.mp4', createdAt: '', updatedAt: '' } as RenderJob,
      { _id: 'r2', trabajo_id: 't', pagina_id: 'p1', estado: 'error', createdAt: '', updatedAt: '' } as RenderJob,
    ]

    component.descargarGrupo(renders)

    const req = httpMock.expectOne(`${environment.apiUrl}/renders/r1/descargar`)
    expect(req.request.method).toBe('GET')
    req.flush(new Blob(['x']))

    httpMock.expectNone(`${environment.apiUrl}/renders/r2/descargar`)
  })

  it('grupo: no muestra footer de decisión mientras alguna red sigue renderizando', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'procesando',
        modo: 'linea_grafica',
        createdAt: '',
        updatedAt: '',
      },
      renders: [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', plataforma: 'facebook', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'renderizando', plataforma: 'instagram', createdAt: '', updatedAt: '' },
      ],
    })
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.render-card__footer')).toBeNull()
  })

  it('grupo: muestra el footer de decisión (habilitado) cuando una red erroró y la otra quedó lista', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        modo: 'linea_grafica',
        createdAt: '',
        updatedAt: '',
      },
      renders: [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'listo', plataforma: 'facebook', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'error', plataforma: 'instagram', createdAt: '', updatedAt: '' },
      ],
    })
    fixture.detectChanges()

    const footer = fixture.nativeElement.querySelector('.render-card__footer')
    expect(footer).not.toBeNull()
    expect(footer.querySelector('[title="Aceptar"]')).not.toBeNull()

    footer.querySelector('[title="Aceptar"]').click()

    const req = httpMock.expectOne(`${environment.apiUrl}/renders/r1`)
    expect(req.request.method).toBe('PATCH')
    req.flush({ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', plataforma: 'facebook', createdAt: '', updatedAt: '' })
    httpMock.expectNone(`${environment.apiUrl}/renders/r2`)
  })

  it('grupo: muestra "Ver publicación" cuando todos los renders decidibles del grupo ya están publicados', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        modo: 'linea_grafica',
        createdAt: '',
        updatedAt: '',
      },
      renders: [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', plataforma: 'facebook', createdAt: '', updatedAt: '' }],
    })
    component.destinos.set([
      { _id: 'd1', render_id: 'r1', pagina_id: 'p1', plataforma: 'facebook', estado: 'publicado', incluido: true, tipo_publicacion: 'reel', intentos: 0, caption: '', hashtags: [] },
    ])
    fixture.detectChanges()

    const footer = fixture.nativeElement.querySelector('.render-card__footer')
    expect(footer.querySelector('[title="Aceptar"]')).toBeNull()
    expect(footer.querySelector('[title="Ver publicación"]')).not.toBeNull()
  })

  it('anchoTarjeta: usa el alto fijo de la categoría de formato + el ratio real, sin sumar la franja si no corresponde', () => {
    component.onThumbnailLoad('r1', { target: { naturalWidth: 1080, naturalHeight: 1920 } } as unknown as Event)

    expect(component.anchoTarjeta('r1', false)).toBe(Math.round(455 * (1080 / 1920)))
  })

  it('anchoTarjeta: suma 22px cuando la página tiene franja de redes (2+ renders)', () => {
    component.onThumbnailLoad('r1', { target: { naturalWidth: 1080, naturalHeight: 1920 } } as unknown as Event)

    const sinFranja = component.anchoTarjeta('r1', false)
    const conFranja = component.anchoTarjeta('r1', true)

    expect(conFranja).toBe(sinFranja + 22)
  })

  it('el ancho de la card no se estira por un título largo sin límite de ancho', () => {
    const httpMock = TestBed.inject(HttpTestingController)
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([
      { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    ])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush({
      trabajo: {
        _id: 'test-id',
        usuario_id: 'u1',
        input_path: 'a.mp4',
        tipo: 'video',
        contexto: 'contexto',
        paginas_ids: ['p1'],
        estado_general: 'completo',
        modo: 'linea_grafica',
        createdAt: '',
        updatedAt: '',
      },
      renders: [
        {
          _id: 'r1',
          trabajo_id: 'test-id',
          pagina_id: 'p1',
          estado: 'listo',
          plataforma: 'facebook',
          titulo: 'Un título generado por IA mucho más largo que el ancho real de la card compacta',
          subtitulo: 'Bajada',
          createdAt: '',
          updatedAt: '',
        },
      ],
    })
    fixture.detectChanges()

    component.onThumbnailLoad('r1', { target: { naturalWidth: 1080, naturalHeight: 1920 } } as unknown as Event)
    fixture.detectChanges()

    const card = fixture.nativeElement.querySelector('.render-card')
    expect(card.style.width).toBe(`${Math.round(455 * (1080 / 1920))}px`)
  })
})
