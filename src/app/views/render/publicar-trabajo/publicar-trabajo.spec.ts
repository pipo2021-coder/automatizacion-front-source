import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router'
import { of } from 'rxjs'
import { environment } from '@/environments/environment'
import { Destino, Pagina, TrabajoConRenders } from '@/app/types'
import { RenderWebsocketService } from '@core/services/websocket.service'
import { PublicarTrabajo } from './publicar-trabajo'

describe('PublicarTrabajo', () => {
  let fixture: ComponentFixture<PublicarTrabajo>
  let component: PublicarTrabajo
  let httpMock: HttpTestingController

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

  const trabajoConRenders = (renders: TrabajoConRenders['renders'] = [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }]): TrabajoConRenders => ({
    trabajo: {
      _id: 'test-id',
      usuario_id: 'u1',
      input_path: 'a.mp4',
      tipo: 'video',
      contexto: '',
      paginas_ids: ['p1'],
      estado_general: 'completo',
      createdAt: '2026-07-07T00:00:00.000Z',
      updatedAt: '2026-07-07T00:00:00.000Z',
    },
    renders,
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
    caption: '',
    hashtags: [],
    ...overrides,
  })

  function flushCargaInicial(destinos: Destino[] = [destino()], renders?: TrabajoConRenders['renders'], paginas: Pagina[] = [pagina()]) {
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush(paginas)
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/preparar`).flush(destinos)
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id`).flush(renders ? trabajoConRenders(renders) : trabajoConRenders())
    // RenderCard (Task 5) y el effect de preview del panel piden thumbnail;
    // se resuelven con flush individual donde el test lo necesite.
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicarTrabajo],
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

    fixture = TestBed.createComponent(PublicarTrabajo)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    fixture.detectChanges()
  })

  afterEach(() => {
    // Nota (deviation vs. brief): flushear con Blob las requests JSON
    // pendientes revienta en Angular 21 (`_toJsonBody` rechaza Blobs
    // explícitamente en @angular/common/http/testing) — solo las requests
    // `responseType: 'blob'` (previews) aceptan Blob. Las JSON pendientes
    // (ej. en 'should create', que no llama flushCargaInicial) se drenan
    // con un array vacío para no romper los `for...of`/`.filter` que corren
    // sincrónicamente dentro del `.subscribe(next: ...)` del componente.
    const pendientes = httpMock.match(() => true)
    pendientes.forEach((req) => req.flush(req.request.responseType === 'blob' ? new Blob(['x']) : []))
    component.ngOnDestroy()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('al cargar, llama preparar() y cruza destinos con renders/paginas', () => {
    flushCargaInicial([destino()])
    fixture.detectChanges()

    expect(component.renderesAceptados().length).toBe(1)
    expect(component.destinosPorRender().get('r1')?.length).toBe(1)
    expect(component.paginasPorId().get('p1')?.nombre).toBe('Radar Illimani')
  })

  it('selecciona y expande el primer render aceptado automáticamente al cargar', () => {
    flushCargaInicial([destino()])
    fixture.detectChanges()

    expect(component.seleccionado()).toBe('r1')
    expect(component.expandidos().has('r1')).toBeTrue()
  })

  it('toggleExpandido: colapsar no borra la selección (el preview sigue mostrando el último seleccionado)', () => {
    flushCargaInicial([destino()])
    fixture.detectChanges()

    component.toggleExpandido('r1')
    expect(component.expandidos().has('r1')).toBeFalse()
    expect(component.seleccionado()).toBe('r1')
  })

  const dosRendersAceptados: TrabajoConRenders['renders'] = [
    { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
    { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
  ]

  it('toggleExpandido ya no cambia la selección — abrir/cerrar el acordeón es independiente de qué preview se muestra', () => {
    flushCargaInicial([destino({ render_id: 'r1' }), destino({ _id: 'd2', render_id: 'r2' })], dosRendersAceptados)
    fixture.detectChanges()
    expect(component.seleccionado()).toBe('r1')

    component.toggleExpandido('r2')

    expect(component.expandidos().has('r2')).toBeTrue()
    expect(component.seleccionado()).toBe('r1')
  })

  it('onHoverRender selecciona ese render para el preview (el disparador real es el hover de la card, no el click)', () => {
    flushCargaInicial([destino({ render_id: 'r1' }), destino({ _id: 'd2', render_id: 'r2' })], dosRendersAceptados)
    fixture.detectChanges()
    expect(component.seleccionado()).toBe('r1')

    component.onHoverRender('r2')

    expect(component.seleccionado()).toBe('r2')
  })

  it('totalPublicables cuenta solo los destinos borrador+incluido con caption y al menos un hashtag', () => {
    flushCargaInicial([
      destino({ estado: 'borrador', incluido: true, caption: 'texto', hashtags: ['#a'] }),
      destino({ _id: 'd2', plataforma: 'instagram', estado: 'publicado' }),
    ])
    fixture.detectChanges()

    expect(component.totalPublicables()).toBe(1)
  })

  it('totalPublicables NO cuenta un destino borrador+incluido si le falta caption o hashtags', () => {
    flushCargaInicial(
      [
        destino({ _id: 'd1', render_id: 'r1', estado: 'borrador', incluido: true, caption: '', hashtags: ['#a'] }),
        destino({ _id: 'd2', render_id: 'r2', plataforma: 'instagram', estado: 'borrador', incluido: true, caption: 'texto', hashtags: [] }),
      ],
      [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p-inexistente', estado: 'aceptado', createdAt: '', updatedAt: '' },
      ]
    )
    fixture.detectChanges()

    expect(component.totalPublicables()).toBe(0)
  })

  it('progresoPublicacion ignora los destinos en borrador (nada "en curso" todavía)', () => {
    flushCargaInicial([
      destino({ _id: 'd1', estado: 'borrador' }),
      destino({ _id: 'd2', plataforma: 'instagram', estado: 'borrador' }),
    ])
    fixture.detectChanges()

    expect(component.progresoPublicacion()).toEqual({ completados: 0, total: 0 })
  })

  it('progresoPublicacion cuenta pendiente/publicando como "en curso, no terminado" y publicado/error como completados', () => {
    flushCargaInicial([
      destino({ _id: 'd1', estado: 'pendiente' }),
      destino({ _id: 'd2', plataforma: 'instagram', estado: 'publicando' }),
      destino({ _id: 'd3', estado: 'publicado' }),
      destino({ _id: 'd4', plataforma: 'instagram', estado: 'error' }),
      destino({ _id: 'd5', estado: 'borrador' }),
    ])
    fixture.detectChanges()

    expect(component.progresoPublicacion()).toEqual({ completados: 2, total: 4 })
  })

  it('publicarTodo() llama al servicio y mergea el resultado en destinos()', () => {
    flushCargaInicial([destino({ estado: 'borrador' })])
    fixture.detectChanges()

    component.publicarTodo()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/publicar`)
    req.flush([destino({ estado: 'pendiente' })])

    expect(component.destinos()[0].estado).toBe('pendiente')
    expect(component.publicandoTodo()).toBeFalse()
  })

  it('publicarTodo() apaga el flag de loading incluso si el request falla', () => {
    flushCargaInicial([destino({ estado: 'borrador' })])
    fixture.detectChanges()

    component.publicarTodo()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/publicar`)
    req.flush('error', { status: 500, statusText: 'Server Error' })

    expect(component.publicandoTodo()).toBeFalse()
    expect(component.accionError()).not.toBeNull()
  })

  it('eliminarDestino() pide confirmación y no llama al backend si se cancela', () => {
    flushCargaInicial([destino({ estado: 'publicado', external_post_id: 'x' })])
    fixture.detectChanges()
    spyOn(window, 'confirm').and.returnValue(false)

    component.eliminarDestino('d1')

    httpMock.expectNone(`${environment.apiUrl}/trabajos/test-id/destinos/d1/publicacion`)
  })

  it('eliminarDestino() llama DELETE si se confirma, y mergea el resultado', () => {
    flushCargaInicial([destino({ estado: 'publicado', external_post_id: 'x' })])
    fixture.detectChanges()
    spyOn(window, 'confirm').and.returnValue(true)

    component.eliminarDestino('d1')
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1/publicacion`)
    expect(req.request.method).toBe('DELETE')
    req.flush(destino({ estado: 'borrador' }))

    expect(component.destinos()[0].estado).toBe('borrador')
  })

  it('cambiarDestino() aplica el cambio en optimista y lo confirma con PATCH', () => {
    flushCargaInicial([destino({ _id: 'd1', incluido: true, hashtags: ['#ya-tiene'] })])
    fixture.detectChanges()

    component.cambiarDestino('d1', { incluido: false })
    expect(component.destinos()[0].incluido).toBeFalse()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(req.request.body).toEqual({ incluido: false })
    req.flush(destino({ _id: 'd1', incluido: false }))
  })

  it('evento de WS con estado que no requiere refetch actualiza el destino in-place', () => {
    flushCargaInicial([destino({ _id: 'd1', estado: 'borrador' })])
    fixture.detectChanges()

    const ws = TestBed.inject(RenderWebsocketService)
    ;(component as any).onEventoWs({ trabajoId: 'test-id', destinoId: 'd1', estado: 'pendiente' })

    expect(component.destinos()[0].estado).toBe('pendiente')
    expect(ws).toBeTruthy()
  })

  it('evento de WS con estado "publicado" dispara un refetch de destinos', () => {
    flushCargaInicial([destino({ _id: 'd1', estado: 'pendiente' })])
    fixture.detectChanges()
    ;(component as any).onEventoWs({ trabajoId: 'test-id', destinoId: 'd1', estado: 'publicado' })

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos`)
    req.flush([destino({ _id: 'd1', estado: 'publicado', external_post_id: 'abc' })])

    expect(component.destinos()[0].external_post_id).toBe('abc')
  })

  it('volver() navega de vuelta al detalle del trabajo', () => {
    flushCargaInicial([destino()])
    fixture.detectChanges()

    const router = TestBed.inject(Router)
    spyOn(router, 'navigate')
    component.volver()
    expect(router.navigate).toHaveBeenCalledWith(['/trabajos', 'test-id'])
  })

  it('el effect de preview no vuelve a dispararse tras resolver el blob (regresión loop infinito)', () => {
    flushCargaInicial([destino()])
    fixture.detectChanges()

    // Una sola request a la URL de thumbnail: el effect del panel de
    // preview (RenderCard ya no pide su propio thumbnail — muestra el
    // avatar de la página en su lugar). Se resuelve acá; lo que se prueba
    // es que después de esto NO aparezca ninguna request nueva (eso es lo
    // que pasaba con el bug: el effect leía previewUrl() sin untracked() y
    // se volvía a disparar a sí mismo en loop infinito cada vez que hacía
    // .set()).
    const previewUrl = `${environment.apiUrl}/renders/r1/preview?thumbnail=true`
    const requestsIniciales = httpMock.match(previewUrl)
    expect(requestsIniciales.length).toBe(1)
    requestsIniciales.forEach((req) => req.flush(new Blob(['x'])))
    fixture.detectChanges()

    httpMock.expectNone(previewUrl)
  })

  it('onCambioCompartido refleja el caption en optimista en todos los renders vinculados, sin esperar el debounce', () => {
    flushCargaInicial(
      [destino({ _id: 'd1', render_id: 'r1' }), destino({ _id: 'd2', render_id: 'r2', pagina_id: 'p1' })],
      [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
      ]
    )
    fixture.detectChanges()

    component.onCambioCompartido({ caption: 'nuevo caption', hashtags: ['#a'] })

    expect(component.destinos().every((d) => d.caption === 'nuevo caption')).toBeTrue()
  })

  // Este proyecto usa change detection zoneless (provideZonelessChangeDetection),
  // así que fakeAsync/tick no aplican para el debounceTime de RxJS acá —
  // se espera en tiempo real, un poco por encima de los 500ms del debounce.
  const esperarDebounce = () => new Promise((resolve) => setTimeout(resolve, 600))

  it('onCambioCompartido persiste con debounce (PATCH por cada destino vinculado, uno solo por más que se escriba varias veces)', async () => {
    flushCargaInicial([destino({ _id: 'd1', render_id: 'r1' })])
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`).flush(destino({ _id: 'd1', hashtags: ['#RadarIllimani'] }))

    component.onCambioCompartido({ caption: 'a', hashtags: [] })
    component.onCambioCompartido({ caption: 'ab', hashtags: [] })
    component.onCambioCompartido({ caption: 'abc', hashtags: [] })

    httpMock.expectNone(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)

    await esperarDebounce()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(req.request.body).toEqual({ caption: 'abc', hashtags: ['#RadarIllimani'] })
    req.flush(destino({ _id: 'd1', caption: 'abc', hashtags: ['#RadarIllimani'] }))
  })

  it('guardarCaption() desvincula ese render — cambios posteriores en el caption compartido no lo tocan', async () => {
    flushCargaInicial(
      [
        destino({ _id: 'd1', render_id: 'r1', caption: 'propio', hashtags: ['#ya-tiene'] }),
        destino({ _id: 'd2', render_id: 'r2', pagina_id: 'p1', hashtags: ['#ya-tiene'] }),
      ],
      [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
      ]
    )
    fixture.detectChanges()

    component.guardarCaption('r1', { caption: 'editado a mano', hashtags: [] })
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`).flush(destino({ _id: 'd1', caption: 'editado a mano' }))

    component.onCambioCompartido({ caption: 'compartido nuevo', hashtags: [] })
    await esperarDebounce()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d2`)
    req.flush(destino({ _id: 'd2', caption: 'compartido nuevo' }))
    httpMock.expectNone(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)

    expect(component.destinos().find((d) => d._id === 'd1')?.caption).toBe('editado a mano')
    expect(component.destinos().find((d) => d._id === 'd2')?.caption).toBe('compartido nuevo')
  })

  it('siembra el hashtag de página en cada destino recién creado, según la página de su propio render', () => {
    flushCargaInicial(
      [destino({ _id: 'd1', render_id: 'r1', hashtags: [] }), destino({ _id: 'd2', render_id: 'r2', hashtags: [] })],
      [
        { _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 'test-id', pagina_id: 'p2', estado: 'aceptado', createdAt: '', updatedAt: '' },
      ],
      [pagina(), pagina({ _id: 'p2', nombre: 'Alteño Alerta' })]
    )
    fixture.detectChanges()

    const reqD1 = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(reqD1.request.body).toEqual({ hashtags: ['#RadarIllimani'] })
    reqD1.flush(destino({ _id: 'd1', hashtags: ['#RadarIllimani'] }))

    const reqD2 = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d2`)
    expect(reqD2.request.body).toEqual({ hashtags: ['#AltenoAlerta'] })
    reqD2.flush(destino({ _id: 'd2', hashtags: ['#AltenoAlerta'] }))

    expect(component.destinos().find((d) => d._id === 'd1')?.hashtags).toEqual(['#RadarIllimani'])
    expect(component.destinos().find((d) => d._id === 'd2')?.hashtags).toEqual(['#AltenoAlerta'])
  })

  it('onCambioCompartido agrega el hashtag de página encima de los compartidos, sin pisarlo', async () => {
    flushCargaInicial([destino({ _id: 'd1', render_id: 'r1' })])
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`).flush(destino({ _id: 'd1', hashtags: ['#RadarIllimani'] }))

    component.onCambioCompartido({ caption: 'texto', hashtags: ['#a', '#b'] })
    await esperarDebounce()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(req.request.body).toEqual({ caption: 'texto', hashtags: ['#a', '#b', '#RadarIllimani'] })
    req.flush(destino({ _id: 'd1', caption: 'texto', hashtags: ['#a', '#b', '#RadarIllimani'] }))
  })

  it('guardarCaption() (edición manual de un render) no vuelve a agregar el hashtag de página si el usuario lo sacó', () => {
    flushCargaInicial([destino({ _id: 'd1', render_id: 'r1' })])
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`).flush(destino({ _id: 'd1', hashtags: ['#RadarIllimani'] }))

    component.guardarCaption('r1', { caption: 'a mano', hashtags: ['#otro'] })

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(req.request.body).toEqual({ caption: 'a mano', hashtags: ['#otro'] })
    req.flush(destino({ _id: 'd1', caption: 'a mano', hashtags: ['#otro'] }))
  })

  it('siembra el hashtag de página Y de región cuando la página tiene región configurada', () => {
    flushCargaInicial(
      [destino({ _id: 'd1', render_id: 'r1', hashtags: [] })],
      [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }],
      [pagina({ region: 'La Paz' })]
    )
    fixture.detectChanges()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(req.request.body).toEqual({ hashtags: ['#RadarIllimani', '#LaPaz'] })
    req.flush(destino({ _id: 'd1', hashtags: ['#RadarIllimani', '#LaPaz'] }))

    expect(component.destinos().find((d) => d._id === 'd1')?.hashtags).toEqual(['#RadarIllimani', '#LaPaz'])
  })

  it('onCambioCompartido agrega el hashtag de página Y de región encima de los compartidos, sin pisarlos', async () => {
    flushCargaInicial(
      [destino({ _id: 'd1', render_id: 'r1' })],
      [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }],
      [pagina({ region: 'La Paz' })]
    )
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`).flush(destino({ _id: 'd1', hashtags: ['#RadarIllimani', '#LaPaz'] }))

    component.onCambioCompartido({ caption: 'texto', hashtags: ['#a', '#b'] })
    await esperarDebounce()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(req.request.body).toEqual({ caption: 'texto', hashtags: ['#a', '#b', '#RadarIllimani', '#LaPaz'] })
    req.flush(destino({ _id: 'd1', caption: 'texto', hashtags: ['#a', '#b', '#RadarIllimani', '#LaPaz'] }))
  })

  it('generarCaptions() manda el tono al backend cuando se proporciona', () => {
    flushCargaInicial([destino({ _id: 'd1', render_id: 'r1', hashtags: ['#RadarIllimani'] })])
    fixture.detectChanges()

    component.generarCaptions({ caption: 'base', hashtags: ['#a'], tono: 'serio' })

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/caption-masivo`)
    expect(req.request.body).toEqual({ caption: 'base', hashtags: ['#a'], tono: 'serio' })
    req.flush([destino({ _id: 'd1', caption: 'base', hashtags: ['#a'] })])
  })

  it('generarCaptions() vuelve a sumar el hashtag por defecto (página/región) que el backend pisó, y lo persiste', () => {
    flushCargaInicial(
      [destino({ _id: 'd1', render_id: 'r1' })],
      [{ _id: 'r1', trabajo_id: 'test-id', pagina_id: 'p1', estado: 'aceptado', createdAt: '', updatedAt: '' }],
      [pagina({ region: 'La Paz' })]
    )
    fixture.detectChanges()
    // Siembra inicial del hashtag por defecto.
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`).flush(destino({ _id: 'd1', hashtags: ['#RadarIllimani', '#LaPaz'] }))

    component.generarCaptions({ caption: 'base', hashtags: ['#global'] })

    // El backend responde reescribiendo el destino con SOLO el hashtag
    // global — sin el de página/región (el bug que se está cubriendo).
    const reqMasivo = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/caption-masivo`)
    reqMasivo.flush([destino({ _id: 'd1', caption: 'base', hashtags: ['#global'] })])

    // El front debe volver a sumar el default y persistirlo.
    const reqRepatch = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(reqRepatch.request.body).toEqual({ hashtags: ['#global', '#RadarIllimani', '#LaPaz'] })
    reqRepatch.flush(destino({ _id: 'd1', caption: 'base', hashtags: ['#global', '#RadarIllimani', '#LaPaz'] }))

    expect(component.destinos().find((d) => d._id === 'd1')?.hashtags).toEqual(['#global', '#RadarIllimani', '#LaPaz'])
  })

  it('guardarCaption() que deja el render sin hashtags no reactiva la siembra automática (regresión: loop de re-siembra)', () => {
    // Escenario del bug real encontrado en el whole-branch review: un
    // render que el usuario desvincula a mano (guardarCaption) Y que queda
    // con hashtags: [] — antes del fix, el effect de siembra volvía a
    // verlo como "recién creado, sin hashtags" y reintentaba sembrar el
    // hashtag de página en loop. El guard de `desvinculados` ya evita el
    // re-disparo; este test lo prueba de forma directa y explícita.
    flushCargaInicial([destino({ _id: 'd1', render_id: 'r1' })])
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`).flush(destino({ _id: 'd1', hashtags: ['#RadarIllimani'] }))

    component.guardarCaption('r1', { caption: 'a mano', hashtags: [] })

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(req.request.body).toEqual({ caption: 'a mano', hashtags: [] })
    req.flush(destino({ _id: 'd1', caption: 'a mano', hashtags: [] }))
    fixture.detectChanges()

    // Ningún PATCH nuevo — la siembra automática no debe re-armarse.
    httpMock.expectNone(`${environment.apiUrl}/trabajos/test-id/destinos/d1`)
    expect(component.destinos().find((d) => d._id === 'd1')?.hashtags).toEqual([])
  })
})

describe('PublicarTrabajo — programación', () => {
  let fixture: ComponentFixture<PublicarTrabajo>
  let comp: PublicarTrabajo
  let httpMock: HttpTestingController

  // Con contenido por defecto (caption + hashtag) — a diferencia del
  // factory del describe de arriba — para que "programable/publicable" sea
  // el caso por defecto y los tests solo tengan que desviar el caso que
  // quieren probar (ver 'd' en el primer test: caption: '' para excluirlo).
  const destino = (overrides: Partial<Destino> = {}): Destino => ({
    _id: 'd1',
    render_id: 'r1',
    pagina_id: 'p1',
    plataforma: 'facebook',
    estado: 'borrador',
    incluido: true,
    tipo_publicacion: 'post',
    intentos: 0,
    caption: 'texto',
    hashtags: ['#a'],
    ...overrides,
  })

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicarTrabajo],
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

    fixture = TestBed.createComponent(PublicarTrabajo)
    comp = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    // A propósito, sin fixture.detectChanges(): ngOnInit (y por lo tanto la
    // carga real / el WS) nunca corre, así que no hay requests HTTP en
    // vuelo que puedan interferir con los expectOne/expectNone de cada
    // test — se setean los signals a mano y se fuerza trabajoId.
  })

  it('totalProgramables cuenta borradores y programados con contenido', () => {
    comp.destinos.set([
      destino({ _id: 'a' }),
      destino({ _id: 'b', estado: 'programado' }),
      destino({ _id: 'c', estado: 'publicado' }),
      destino({ _id: 'd', caption: '' }),
    ])
    expect(comp.totalProgramables()).toBe(2)
    expect(comp.hayProgramados()).toBeTrue()
  })

  it('progresoPublicacion no cuenta los programados como en curso', () => {
    comp.destinos.set([destino({ _id: 'a', estado: 'programado' }), destino({ _id: 'b', estado: 'publicado' })])
    expect(comp.progresoPublicacion()).toEqual({ completados: 1, total: 1 })
  })

  it('evento WS programado aplica estado y hora sin refetch', () => {
    comp.destinos.set([destino({ _id: 'd1' })])
    comp['trabajoId'] = 't1'
    comp['onEventoWs']({ trabajoId: 't1', destinoId: 'd1', estado: 'programado', programadoPara: '2026-09-23T22:00:00Z' })
    expect(comp.destinos()[0].estado).toBe('programado')
    expect(comp.destinos()[0].programado_para).toBe('2026-09-23T22:00:00Z')
    httpMock.expectNone(() => true)
  })

  it('evento WS de vuelta a borrador limpia la hora', () => {
    comp.destinos.set([destino({ _id: 'd1', estado: 'programado', programado_para: 'x' })])
    comp['trabajoId'] = 't1'
    comp['onEventoWs']({ trabajoId: 't1', destinoId: 'd1', estado: 'borrador' })
    expect(comp.destinos()[0].programado_para).toBeUndefined()
  })

  it('publicarRender marca como procesando también los programados del render (brief §3.2)', () => {
    comp.destinos.set([
      destino({ _id: 'b', render_id: 'r1' }),
      destino({ _id: 'p', render_id: 'r1', estado: 'programado' }),
      destino({ _id: 'x', render_id: 'r1', estado: 'publicado' }),
    ])
    comp['trabajoId'] = 't1'
    comp.publicarRender('r1')
    expect([...comp.procesandoIds()].sort()).toEqual(['b', 'p'])
    httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/renders/r1/publicar`).flush([])
    expect(comp.procesandoIds().size).toBe(0)
  })

  it('cancelarProgramacionDestino mergea el destino devuelto', () => {
    comp.destinos.set([destino({ _id: 'd1', estado: 'programado' })])
    comp['trabajoId'] = 't1'
    comp.cancelarProgramacionDestino('d1')
    httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/d1/programacion`).flush(destino({ _id: 'd1' }))
    expect(comp.destinos()[0].estado).toBe('borrador')
  })

  it('un 409 al cancelar refresca el listado y avisa', () => {
    comp.destinos.set([destino({ _id: 'd1', estado: 'programado' })])
    comp['trabajoId'] = 't1'
    comp.cancelarProgramacionDestino('d1')
    httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos/d1/programacion`).flush(null, { status: 409, statusText: 'Conflict' })
    httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/destinos`).flush([destino({ _id: 'd1', estado: 'pendiente' })])
    expect(comp.accionError()).toBe('El destino cambió mientras editabas. Se actualizó el listado.')
    expect(comp.destinos()[0].estado).toBe('pendiente')
  })

  it('cancelarProgramacionTrabajo: un segundo click mientras el DELETE está en vuelo no manda un segundo request', () => {
    comp.destinos.set([destino({ _id: 'd1', estado: 'programado' })])
    comp['trabajoId'] = 't1'
    spyOn(window, 'confirm').and.returnValue(true)

    comp.cancelarProgramacionTrabajo()
    expect(comp.cancelandoProgramacionTrabajo()).toBeTrue()

    comp.cancelarProgramacionTrabajo()
    httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/programacion`).flush([destino({ _id: 'd1', estado: 'borrador' })])

    expect(comp.cancelandoProgramacionTrabajo()).toBeFalse()
    expect(comp.destinos()[0].estado).toBe('borrador')
  })

  it('cancelarProgramacionTrabajo: la guarda se libera también si el DELETE falla', () => {
    comp.destinos.set([destino({ _id: 'd1', estado: 'programado' })])
    comp['trabajoId'] = 't1'
    spyOn(window, 'confirm').and.returnValue(true)

    comp.cancelarProgramacionTrabajo()
    httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/programacion`).flush(null, { status: 500, statusText: 'Server Error' })

    expect(comp.cancelandoProgramacionTrabajo()).toBeFalse()

    // Liberada la guarda, un click posterior sí manda un nuevo DELETE.
    comp.cancelarProgramacionTrabajo()
    httpMock.expectOne(`${environment.apiUrl}/trabajos/t1/programacion`).flush([destino({ _id: 'd1', estado: 'borrador' })])
  })
})
