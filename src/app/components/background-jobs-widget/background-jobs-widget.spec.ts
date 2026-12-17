import { WritableSignal, signal } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'
import { Component } from '@angular/core'
import { ProgresoPublicacionInfo, ProgresoTrabajoInfo } from '@/app/types'
import { TrabajosProgresoService } from '@core/services/trabajos-progreso.service'
import { BackgroundJobsWidget, esRutaListado, esRutaPublicar } from './background-jobs-widget'

@Component({ template: '', standalone: true })
class DummyComponent {}

describe('esRutaListado', () => {
  it('reconoce el listado exacto', () => {
    expect(esRutaListado('/trabajos')).toBe(true)
  })

  it('ignora query params', () => {
    expect(esRutaListado('/trabajos?foo=bar')).toBe(true)
  })

  it('no matchea el detalle de un trabajo puntual', () => {
    expect(esRutaListado('/trabajos/abc123')).toBe(false)
  })

  it('no matchea otras rutas', () => {
    expect(esRutaListado('/render/nuevo')).toBe(false)
  })
})

describe('esRutaPublicar', () => {
  it('reconoce la pantalla de publicar de un trabajo puntual', () => {
    expect(esRutaPublicar('/trabajos/abc123/publicar')).toBe(true)
  })

  it('ignora query params', () => {
    expect(esRutaPublicar('/trabajos/abc123/publicar?tab=x')).toBe(true)
  })

  it('no matchea el listado', () => {
    expect(esRutaPublicar('/trabajos')).toBe(false)
  })

  it('no matchea el detalle de un trabajo (sin /publicar)', () => {
    expect(esRutaPublicar('/trabajos/abc123')).toBe(false)
  })

  it('no matchea otras rutas', () => {
    expect(esRutaPublicar('/render/nuevo')).toBe(false)
  })
})

describe('BackgroundJobsWidget', () => {
  let fixture: ComponentFixture<BackgroundJobsWidget>
  let trabajosSignal: WritableSignal<Map<string, ProgresoTrabajoInfo>>
  let publicacionesSignal: WritableSignal<Map<string, ProgresoPublicacionInfo>>
  let router: Router

  beforeEach(async () => {
    trabajosSignal = signal(new Map())
    publicacionesSignal = signal(new Map())

    await TestBed.configureTestingModule({
      imports: [BackgroundJobsWidget],
      providers: [
        provideRouter([{ path: '**', component: DummyComponent }]),
        { provide: TrabajosProgresoService, useValue: { trabajosCorriendo: trabajosSignal, publicacionesEnCurso: publicacionesSignal } },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(BackgroundJobsWidget)
    router = TestBed.inject(Router)
  })

  it('no se muestra si no hay trabajos ni publicaciones corriendo', () => {
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.background-jobs-widget')).toBeNull()
  })

  it('se muestra cuando hay trabajos corriendo y no estamos en /trabajos', async () => {
    trabajosSignal.set(new Map([['t1', { contexto: 'Nota', tipo: 'video', completados: 1, total: 4 }]]))
    await router.navigateByUrl('/render/nuevo')

    fixture.detectChanges()

    const widget = fixture.nativeElement.querySelector('.background-jobs-widget')
    expect(widget).not.toBeNull()
    expect(widget.textContent).toContain('Renders en curso (1)')
    expect(widget.textContent).toContain('1/4')
  })

  it('se oculta en /trabajos aunque haya trabajos corriendo', async () => {
    trabajosSignal.set(new Map([['t1', { contexto: 'Nota', tipo: 'video', completados: 1, total: 4 }]]))
    await router.navigateByUrl('/trabajos')

    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.background-jobs-widget')).toBeNull()
  })

  it('colapsar renders oculta el cuerpo de esa sección pero mantiene el header visible', async () => {
    trabajosSignal.set(new Map([['t1', { contexto: 'Nota', tipo: 'video', completados: 1, total: 4 }]]))
    await router.navigateByUrl('/render/nuevo')
    fixture.detectChanges()

    fixture.componentInstance.toggleColapsado()
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.background-jobs-widget__body')).toBeNull()
    expect(fixture.nativeElement.querySelector('.background-jobs-widget')).not.toBeNull()
  })

  it('se muestra la sección de publicaciones cuando hay publicaciones corriendo y no estamos en /trabajos/:id/publicar', async () => {
    publicacionesSignal.set(new Map([['t1', { contexto: 'Nota de prensa', publicando: 3 }]]))
    await router.navigateByUrl('/render/nuevo')

    fixture.detectChanges()

    const widget = fixture.nativeElement.querySelector('.background-jobs-widget')
    expect(widget).not.toBeNull()
    expect(widget.textContent).toContain('Publicaciones en curso (1)')
    expect(widget.textContent).toContain('Nota de prensa')
    expect(widget.textContent).toContain('3 publicándose')
  })

  it('la sección de publicaciones se oculta en /trabajos/:id/publicar aunque haya publicaciones corriendo', async () => {
    publicacionesSignal.set(new Map([['t1', { contexto: 'Nota de prensa', publicando: 3 }]]))
    await router.navigateByUrl('/trabajos/t1/publicar')

    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.background-jobs-widget')).toBeNull()
  })

  it('con renders Y publicaciones corriendo a la vez, las dos secciones se muestran juntas', async () => {
    trabajosSignal.set(new Map([['t1', { contexto: 'Nota', tipo: 'video', completados: 1, total: 4 }]]))
    publicacionesSignal.set(new Map([['t2', { contexto: 'Otra nota', publicando: 1 }]]))
    await router.navigateByUrl('/render/nuevo')

    fixture.detectChanges()

    const widget = fixture.nativeElement.querySelector('.background-jobs-widget')
    expect(widget.textContent).toContain('Renders en curso (1)')
    expect(widget.textContent).toContain('Publicaciones en curso (1)')
  })

  it('colapsar publicaciones oculta el cuerpo de esa sección sin afectar la de renders', async () => {
    trabajosSignal.set(new Map([['t1', { contexto: 'Nota', tipo: 'video', completados: 1, total: 4 }]]))
    publicacionesSignal.set(new Map([['t2', { contexto: 'Otra nota', publicando: 1 }]]))
    await router.navigateByUrl('/render/nuevo')
    fixture.detectChanges()

    fixture.componentInstance.toggleColapsadoPublicaciones()
    fixture.detectChanges()

    const cuerpos = fixture.nativeElement.querySelectorAll('.background-jobs-widget__body')
    expect(cuerpos.length).toBe(1)
    expect(fixture.nativeElement.textContent).toContain('1/4')
    expect(fixture.nativeElement.textContent).not.toContain('publicándose')
  })

  it('click en una fila de publicación navega a /trabajos/:id/publicar', async () => {
    publicacionesSignal.set(new Map([['t1', { contexto: 'Nota de prensa', publicando: 3 }]]))
    await router.navigateByUrl('/render/nuevo')
    fixture.detectChanges()

    const link = fixture.nativeElement.querySelector('.background-jobs-widget a[href="/trabajos/t1/publicar"]')
    expect(link).not.toBeNull()
  })
})
