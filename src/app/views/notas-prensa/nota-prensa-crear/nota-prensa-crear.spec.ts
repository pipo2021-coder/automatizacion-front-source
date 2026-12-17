import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { NotaPrensaCrear } from './nota-prensa-crear'

// Rellena lo mínimo para pasar las validaciones de onSubmit() sin depender
// del template (no hace falta renderizar ni cargar páginas del backend para
// probar la rama de programación).
function llenarFormularioValido(comp: NotaPrensaCrear): void {
  comp.titulo.set('Un título')
  comp.cuerpo.set('Un cuerpo')
  comp.imagenes.set([new File(['x'], 'foto.png', { type: 'image/png' })])
  comp.selectedPaginaIds.set(new Set(['p1']))
}

describe('NotaPrensaCrear', () => {
  let fixture: ComponentFixture<NotaPrensaCrear>
  let comp: NotaPrensaCrear
  let httpMock: HttpTestingController

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotaPrensaCrear],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents()

    fixture = TestBed.createComponent(NotaPrensaCrear)
    comp = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    // No detectChanges(): estos tests ejercitan onSubmit() directamente, sin
    // renderizar el template ni disparar ngOnInit (que pediría GET /paginas).
    // El flag de producción (R6) está en false — estos tests ejercitan la
    // rama de programación, así que la prenden acá. `readonly` es solo
    // chequeo de compilación, así que `as any` alcanza para pisarla en runtime.
    ;(comp as any).programacionHabilitada = true
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('manda posicion_portada solo si la nota va en portada', () => {
    llenarFormularioValido(comp)
    comp.destacarPortada.set(true)
    comp.posicionPortada.set(3)
    comp.onSubmit()
    const body = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`).request.body as FormData
    expect(body.get('posicion_portada')).toBe('3')
  })

  it('no manda posicion_portada si se destildó "Va en portada"', () => {
    llenarFormularioValido(comp)
    comp.destacarPortada.set(false)
    comp.posicionPortada.set(3)
    comp.onSubmit()
    const body = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`).request.body as FormData
    expect(body.has('posicion_portada')).toBeFalse()
  })

  it('en modo programar sin ventana válida no envía', () => {
    llenarFormularioValido(comp)
    comp.modo.set('programar')
    comp.ventana.set(null)

    comp.onSubmit()

    httpMock.expectNone(`${environment.apiUrl}/notas-prensa`)
    expect(comp.validationError()).toBe('Elige una ventana de programación válida.')
  })

  it('en modo programar manda la ventana', () => {
    llenarFormularioValido(comp)
    comp.modo.set('programar')
    comp.ventana.set({ inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' })

    comp.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    const body = req.request.body as FormData
    expect(body.get('programar_inicio')).toBe('2026-09-23T18:00:00-04:00')
    req.flush({ _id: 'n1' })
  })

  it('en modo ahora no manda ventana aunque haya una', () => {
    llenarFormularioValido(comp)
    comp.ventana.set({ inicio: 'x', fin: 'y' })

    comp.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    const body = req.request.body as FormData
    expect(body.has('programar_inicio')).toBeFalse()
    req.flush({ _id: 'n1' })
  })

  it('con el flag de programación apagado, no manda programar_* aunque modo sea programar con ventana', () => {
    ;(comp as any).programacionHabilitada = false
    llenarFormularioValido(comp)
    comp.modo.set('programar')
    comp.ventana.set({ inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' })

    comp.onSubmit()

    const req = httpMock.expectOne(`${environment.apiUrl}/notas-prensa`)
    const body = req.request.body as FormData
    expect(body.has('programar_inicio')).toBeFalse()
    expect(body.has('programar_fin')).toBeFalse()
    req.flush({ _id: 'n1' })
  })

  it('no renderiza el bloque de Publicar ahora / Programar con el flag apagado', () => {
    ;(comp as any).programacionHabilitada = false
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/paginas?modo=wordpress`).flush([])

    expect(fixture.nativeElement.querySelector('#modo-programar')).toBeNull()
  })

  it('renderiza el bloque de Publicar ahora / Programar con el flag prendido', () => {
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/paginas?modo=wordpress`).flush([])

    expect(fixture.nativeElement.querySelector('#modo-programar')).not.toBeNull()
  })
})
