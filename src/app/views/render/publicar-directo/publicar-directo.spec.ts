import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { environment } from '@/environments/environment'
import { Pagina, Trabajo } from '@/app/types'
import { TrabajosProgresoService } from '@core/services/trabajos-progreso.service'
import { PublicarDirecto } from './publicar-directo'

describe('PublicarDirecto', () => {
  let component: PublicarDirecto
  let fixture: ComponentFixture<PublicarDirecto>
  let httpMock: HttpTestingController

  const paginas: Pagina[] = [
    { _id: 'p1', nombre: 'Radar Illimani', fb_page_id: 'fb1', ig_business_id: 'ig1', overlay_formats: [], font_path: '', font_color: '' },
    { _id: 'p2', nombre: 'Alteño Alerta', fb_page_id: 'fb2', ig_business_id: '', overlay_formats: [], font_path: '', font_color: '' },
  ]

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicarDirecto],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents()

    fixture = TestBed.createComponent(PublicarDirecto)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/paginas?modo=directo`).flush(paginas)
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('carga las páginas de getPaginasModoDirecto()', () => {
    expect(component.paginas()).toEqual(paginas)
    expect(component.loadingPaginas()).toBe(false)
  })

  it('puedePublicar() es false sin archivo, páginas, caption o hashtags', () => {
    expect(component.puedePublicar()).toBe(false)

    component.selectedFile.set(new File(['x'], 'video.mp4', { type: 'video/mp4' }))
    expect(component.puedePublicar()).toBe(false)

    component.togglePagina('p1', true)
    expect(component.puedePublicar()).toBe(false)

    component.captionCompartido.set('hola')
    expect(component.puedePublicar()).toBe(false)

    component.hashtagsCompartidos.set(['#a'])
    expect(component.puedePublicar()).toBe(true)
  })

  it('togglePagina() agrega/saca ids del set, y quita el override al deseleccionar', () => {
    component.togglePagina('p1', true)
    expect(component.isSelected('p1')).toBe(true)

    component.editarPagina('p1')
    component.onCaptionOverrideChange('p1', 'propio')
    expect(component.tienePersonalizacion('p1')).toBe(true)

    component.togglePagina('p1', false)
    expect(component.isSelected('p1')).toBe(false)
    expect(component.tienePersonalizacion('p1')).toBe(false)
  })

  it('captionDe()/hashtagsDe() heredan del compartido salvo que la página tenga override', () => {
    component.captionCompartido.set('compartido')
    component.hashtagsCompartidos.set(['#a'])
    component.togglePagina('p1', true)

    expect(component.captionDe('p1')).toBe('compartido')
    expect(component.hashtagsDe('p1')).toEqual(['#a'])

    component.editarPagina('p1')
    component.onCaptionOverrideChange('p1', 'propio de p1')
    expect(component.captionDe('p1')).toBe('propio de p1')
    expect(component.hashtagsDe('p1')).toEqual(['#a']) // hashtags no editados, sigue heredando
  })

  it('onSubmit() llama a crearTrabajoDirecto() y navega al detalle', () => {
    const router = TestBed.inject(Router)
    const navigateSpy = spyOn(router, 'navigate')
    const trabajosProgresoService = TestBed.inject(TrabajosProgresoService)
    spyOn(trabajosProgresoService, 'registrarTrabajoNuevo')

    const archivo = new File(['x'], 'video.mp4', { type: 'video/mp4' })
    component.selectedFile.set(archivo)
    component.togglePagina('p1', true)
    component.togglePagina('p2', true)
    component.captionCompartido.set('caption compartido')
    component.hashtagsCompartidos.set(['#a'])
    component.editarPagina('p2')
    component.onCaptionOverrideChange('p2', 'propio de p2')

    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/directo`)
    const body = req.request.body as FormData
    expect(body.get('overridesPorPagina')).toBe(JSON.stringify({ p2: { caption: 'propio de p2', hashtags: ['#a'] } }))

    const trabajoCreado: Trabajo = {
      _id: 't1',
      usuario_id: 'u1',
      input_path: 'video.mp4',
      tipo: 'video',
      contexto: '',
      paginas_ids: ['p1', 'p2'],
      estado_general: 'procesando',
      createdAt: '2026-07-13T00:00:00.000Z',
      updatedAt: '2026-07-13T00:00:00.000Z',
      modo: 'directo',
    }
    req.flush(trabajoCreado)

    expect(trabajosProgresoService.registrarTrabajoNuevo).toHaveBeenCalledWith(trabajoCreado)
    expect(navigateSpy).toHaveBeenCalledWith(['/trabajos', 't1'])
  })

  it('onSubmit() no llama al backend si el formulario no es publicable', () => {
    component.onSubmit()
    httpMock.expectNone(`${environment.apiUrl}/trabajos/directo`)
    expect(component.validationError()).not.toBe('')
  })

  it('onSubmit() muestra un mensaje claro en 503 sin romper el formulario', () => {
    component.selectedFile.set(new File(['x'], 'video.mp4', { type: 'video/mp4' }))
    component.togglePagina('p1', true)
    component.captionCompartido.set('hola')
    component.hashtagsCompartidos.set(['#a'])

    component.onSubmit()
    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/directo`)
    req.flush({ message: 'Servicio de colas caído' }, { status: 503, statusText: 'Service Unavailable' })

    expect(component.submitting()).toBe(false)
    expect(component.submitError()).toContain('no pudo encolar')
  })

  describe('origen archivo/link', () => {
    it('setOrigen("link") limpia el archivo ya elegido', () => {
      component.selectedFile.set(new File(['x'], 'video.mp4', { type: 'video/mp4' }))

      component.setOrigen('link')

      expect(component.origen()).toBe('link')
      expect(component.selectedFile()).toBeNull()
    })

    it('setOrigen("archivo") limpia la url ya pegada', () => {
      component.setOrigen('link')
      component.url.set('https://www.tiktok.com/@user/video/123')

      component.setOrigen('archivo')

      expect(component.origen()).toBe('archivo')
      expect(component.url()).toBe('')
    })

    it('onSubmit() en modo link con url válida llama a crearTrabajoDirectoDesdeUrl y navega', () => {
      const router = TestBed.inject(Router)
      const navigateSpy = spyOn(router, 'navigate')
      const trabajosProgresoService = TestBed.inject(TrabajosProgresoService)
      spyOn(trabajosProgresoService, 'registrarTrabajoNuevo')

      component.setOrigen('link')
      component.url.set('https://www.tiktok.com/@user/video/123')
      component.togglePagina('p1', true)
      component.togglePagina('p2', true)
      component.captionCompartido.set('caption compartido')
      component.hashtagsCompartidos.set(['#a'])
      component.editarPagina('p2')
      component.onCaptionOverrideChange('p2', 'propio de p2')

      component.onSubmit()

      const req = httpMock.expectOne(`${environment.apiUrl}/trabajos/directo/desde-url`)
      expect(req.request.method).toBe('POST')
      expect(req.request.body).toEqual({
        url: 'https://www.tiktok.com/@user/video/123',
        paginasIds: ['p1', 'p2'],
        captionCompartido: 'caption compartido',
        hashtagsCompartidos: ['#a'],
        overridesPorPagina: { p2: { caption: 'propio de p2', hashtags: ['#a'] } },
      })

      const trabajoCreado: Trabajo = {
        _id: 't2',
        usuario_id: 'u1',
        input_path: '',
        tipo: 'video',
        contexto: '',
        paginas_ids: ['p1', 'p2'],
        estado_general: 'procesando',
        createdAt: '2026-07-13T00:00:00.000Z',
        updatedAt: '2026-07-13T00:00:00.000Z',
        modo: 'directo',
      }
      req.flush(trabajoCreado)

      expect(trabajosProgresoService.registrarTrabajoNuevo).toHaveBeenCalledWith(trabajoCreado)
      expect(navigateSpy).toHaveBeenCalledWith(['/trabajos', 't2'])
    })

    it('onSubmit() en modo link con url inválida muestra error y no llama al backend', () => {
      component.setOrigen('link')
      component.url.set('https://www.google.com/algo')
      component.togglePagina('p1', true)
      component.captionCompartido.set('hola')
      component.hashtagsCompartidos.set(['#a'])

      component.onSubmit()

      httpMock.expectNone(`${environment.apiUrl}/trabajos/directo/desde-url`)
      expect(component.validationError()).toBe('El link debe ser de TikTok, Facebook o Instagram.')
    })
  })

  describe('programación (brief §3.2 bis)', () => {
    const ventana = { inicio: '2026-09-24T18:00:00-04:00', fin: '2026-09-24T21:00:00-04:00' }

    function completarFormulario(): void {
      component.selectedFile.set(new File(['x'], 'video.mp4', { type: 'video/mp4' }))
      component.togglePagina('p1', true)
      component.captionCompartido.set('hola')
      component.hashtagsCompartidos.set(['#a'])
    }

    it('con el flag prendido y modo programar, manda la ventana en el multipart', () => {
      component.programacionHabilitada = true
      completarFormulario()
      component.modo.set('programar')
      component.ventana.set(ventana)

      component.onSubmit()

      const body = httpMock.expectOne(`${environment.apiUrl}/trabajos/directo`).request.body as FormData
      expect(body.get('programar_inicio')).toBe(ventana.inicio)
      expect(body.get('programar_fin')).toBe(ventana.fin)
    })

    it('desde un link, manda la ventana en el JSON', () => {
      component.programacionHabilitada = true
      component.setOrigen('link')
      component.url.set('https://www.tiktok.com/@medio/video/123')
      component.togglePagina('p1', true)
      component.captionCompartido.set('hola')
      component.hashtagsCompartidos.set(['#a'])
      component.modo.set('programar')
      component.ventana.set(ventana)

      component.onSubmit()

      const body = httpMock.expectOne(`${environment.apiUrl}/trabajos/directo/desde-url`).request.body
      expect(body.programar_inicio).toBe(ventana.inicio)
      expect(body.programar_fin).toBe(ventana.fin)
    })

    it('modo programar sin ventana válida no llama al backend', () => {
      component.programacionHabilitada = true
      completarFormulario()
      component.modo.set('programar')
      component.ventana.set(null)

      component.onSubmit()

      httpMock.expectNone(`${environment.apiUrl}/trabajos/directo`)
      expect(component.validationError()).toContain('ventana')
    })

    it('con el flag apagado nunca manda la ventana, aunque modo haya quedado en programar', () => {
      component.programacionHabilitada = false
      completarFormulario()
      component.modo.set('programar')
      component.ventana.set(ventana)

      component.onSubmit()

      const body = httpMock.expectOne(`${environment.apiUrl}/trabajos/directo`).request.body as FormData
      expect(body.has('programar_inicio')).toBe(false)
      expect(body.has('programar_fin')).toBe(false)
    })

    it('publicar ahora no manda la ventana', () => {
      component.programacionHabilitada = true
      completarFormulario()
      component.modo.set('ahora')
      component.ventana.set(ventana)

      component.onSubmit()

      const body = httpMock.expectOne(`${environment.apiUrl}/trabajos/directo`).request.body as FormData
      expect(body.has('programar_inicio')).toBe(false)
    })
  })
})
