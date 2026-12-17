import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'
import { of } from 'rxjs'
import { environment } from '@/environments/environment'
import { Trabajo } from '@/app/types'
import { TrabajosProgresoService } from '@core/services/trabajos-progreso.service'
import { TrabajosService } from '@core/services/trabajos.service'
import { CreateRender } from './create-render'

describe('CreateRender', () => {
  let component: CreateRender
  let fixture: ComponentFixture<CreateRender>
  let httpMock: HttpTestingController

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateRender],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents()

    fixture = TestBed.createComponent(CreateRender)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/paginas`).flush([])
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('registra el trabajo en TrabajosProgresoService al crearlo exitosamente', () => {
    const trabajosProgresoService = TestBed.inject(TrabajosProgresoService)
    spyOn(trabajosProgresoService, 'registrarTrabajoNuevo')

    component.selectedFile.set(new File(['contenido'], 'video.mp4', { type: 'video/mp4' }))
    component.selectedPaginaIds.set(new Set(['p1']))
    component.contexto.set('Contexto de la noticia')

    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos`)
    expect(req.request.method).toBe('POST')
    const body = req.request.body as FormData
    expect(body.get('contexto')).toBe('Contexto de la noticia')

    const trabajoCreado: Trabajo = {
      _id: 't1',
      usuario_id: 'u1',
      input_path: 'video.mp4',
      tipo: 'video',
      contexto: 'Contexto de la noticia',
      paginas_ids: ['p1'],
      estado_general: 'generando_textos',
      createdAt: '2026-07-07T00:00:00.000Z',
      updatedAt: '2026-07-07T00:00:00.000Z',
    }
    req.flush(trabajoCreado)

    expect(trabajosProgresoService.registrarTrabajoNuevo).toHaveBeenCalledWith(trabajoCreado)
  })

  it('no permite enviar el formulario con contexto vacío', () => {
    component.selectedFile.set(new File(['contenido'], 'video.mp4', { type: 'video/mp4' }))
    component.selectedPaginaIds.set(new Set(['p1']))
    component.contexto.set('   ')

    component.onSubmit()

    httpMock.expectNone(`${environment.apiUrl}/trabajos`)
    expect(component.validationError()).not.toBe('')
  })

  it('el toggle "forzar a vertical" NO aparece en el template cuando el formato detectado es vertical', () => {
    component.selectedFile.set(new File(['contenido'], 'image.jpg', { type: 'image/jpeg' }))
    component.formatoDetectado.set('vertical')
    fixture.detectChanges()

    const toggleLabel = fixture.nativeElement.textContent
    expect(toggleLabel).not.toContain('Forzar a vertical')
  })

  it('el toggle "forzar a vertical" SÍ aparece cuando el formato es horizontal', () => {
    component.selectedFile.set(new File(['contenido'], 'video.mp4', { type: 'video/mp4' }))
    component.formatoDetectado.set('horizontal')
    fixture.detectChanges()

    const modoNormalRadio = fixture.nativeElement.querySelector('#modo-normal') as HTMLInputElement
    const modoVentanaRadio = fixture.nativeElement.querySelector('#modo-ventana') as HTMLInputElement

    expect(modoNormalRadio).toBeTruthy()
    expect(modoVentanaRadio).toBeTruthy()
  })

  it('el toggle "forzar a vertical" empieza en false (Normal) por defecto', () => {
    component.selectedFile.set(new File(['contenido'], 'video.mp4', { type: 'video/mp4' }))
    component.formatoDetectado.set('horizontal')
    fixture.detectChanges()

    const modoNormalRadio = fixture.nativeElement.querySelector('#modo-normal') as HTMLInputElement
    const modoVentanaRadio = fixture.nativeElement.querySelector('#modo-ventana') as HTMLInputElement

    expect(modoNormalRadio.checked).toBe(true)
    expect(modoVentanaRadio.checked).toBe(false)
    expect(component.forzarVertical()).toBe(false)
  })

  it('al seleccionar "Forzar a vertical" y submitear, se incluye modoRender="ventana" en el FormData', () => {
    component.selectedFile.set(new File(['contenido'], 'video.mp4', { type: 'video/mp4' }))
    component.formatoDetectado.set('horizontal')
    component.selectedPaginaIds.set(new Set(['p1']))
    component.contexto.set('Contexto de la noticia')
    component.forzarVertical.set(true)

    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos`)
    expect(req.request.method).toBe('POST')

    const body = req.request.body as FormData
    expect(body.get('modoRender')).toBe('ventana')

    const trabajoCreado: Trabajo = {
      _id: 't2',
      usuario_id: 'u1',
      input_path: 'video.mp4',
      tipo: 'video',
      contexto: 'Contexto de la noticia',
      paginas_ids: ['p1'],
      estado_general: 'procesando',
      createdAt: '2026-07-17T00:00:00.000Z',
      updatedAt: '2026-07-17T00:00:00.000Z',
    }
    req.flush(trabajoCreado)
  })

  it('cuando el formato es horizontal pero forzarVertical es false, NO se incluye modoRender en FormData', () => {
    component.selectedFile.set(new File(['contenido'], 'video.mp4', { type: 'video/mp4' }))
    component.formatoDetectado.set('horizontal')
    component.selectedPaginaIds.set(new Set(['p1']))
    component.contexto.set('Contexto de la noticia')
    component.forzarVertical.set(false)

    component.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/trabajos`)
    expect(req.request.method).toBe('POST')

    const body = req.request.body as FormData
    expect(body.has('modoRender')).toBe(false)

    const trabajoCreado: Trabajo = {
      _id: 't3',
      usuario_id: 'u1',
      input_path: 'video.mp4',
      tipo: 'video',
      contexto: 'Contexto de la noticia',
      paginas_ids: ['p1'],
      estado_general: 'procesando',
      createdAt: '2026-07-17T00:00:00.000Z',
      updatedAt: '2026-07-17T00:00:00.000Z',
    }
    req.flush(trabajoCreado)
  })

  it('cambiar a modo link limpia el archivo seleccionado', () => {
    component.selectedFile.set(new File(['contenido'], 'video.mp4', { type: 'video/mp4' }))
    component.formatoDetectado.set('horizontal')

    component.setOrigen('link')

    expect(component.origen()).toBe('link')
    expect(component.selectedFile()).toBeNull()
    expect(component.formatoDetectado()).toBeNull()
  })

  it('volver a modo archivo limpia la url pegada', () => {
    component.setOrigen('link')
    component.url.set('https://www.tiktok.com/@usuario/video/123')

    component.setOrigen('archivo')

    expect(component.origen()).toBe('archivo')
    expect(component.url()).toBe('')
  })

  it('submit en modo link con url válida llama a crearTrabajoDesdeUrl con los args correctos y navega', () => {
    const trabajosService = TestBed.inject(TrabajosService)
    const trabajosProgresoService = TestBed.inject(TrabajosProgresoService)
    const router = TestBed.inject(Router)
    spyOn(router, 'navigate')
    spyOn(trabajosProgresoService, 'registrarTrabajoNuevo')

    const trabajoCreado: Trabajo = {
      _id: 't-url',
      usuario_id: 'u1',
      input_path: '',
      tipo: 'video',
      contexto: 'Contexto de la noticia',
      paginas_ids: ['p1'],
      estado_general: 'descargando',
      createdAt: '2026-07-24T00:00:00.000Z',
      updatedAt: '2026-07-24T00:00:00.000Z',
    }
    spyOn(trabajosService, 'crearTrabajoDesdeUrl').and.returnValue(of(trabajoCreado))

    component.setOrigen('link')
    component.url.set('https://www.tiktok.com/@usuario/video/123')
    component.selectedPaginaIds.set(new Set(['p1']))
    component.contexto.set('Contexto de la noticia')

    component.onSubmit()

    expect(trabajosService.crearTrabajoDesdeUrl).toHaveBeenCalledWith(
      'https://www.tiktok.com/@usuario/video/123',
      'Contexto de la noticia',
      ['p1'],
      undefined,
      undefined
    )
    expect(trabajosProgresoService.registrarTrabajoNuevo).toHaveBeenCalledWith(trabajoCreado)
    expect(router.navigate).toHaveBeenCalledWith(['/trabajos', 't-url'])
  })

  it('submit en modo link con url inválida muestra el error y NO llama al servicio', () => {
    const trabajosService = TestBed.inject(TrabajosService)
    spyOn(trabajosService, 'crearTrabajoDesdeUrl')

    component.setOrigen('link')
    component.url.set('https://www.google.com/algo')
    component.selectedPaginaIds.set(new Set(['p1']))
    component.contexto.set('Contexto de la noticia')

    component.onSubmit()

    expect(trabajosService.crearTrabajoDesdeUrl).not.toHaveBeenCalled()
    expect(component.validationError()).toBe('El link debe ser de TikTok, Facebook o Instagram.')
  })
})
