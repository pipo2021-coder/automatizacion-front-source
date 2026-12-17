import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { ColumnaCrear } from './columna-crear'

// Rellena lo mínimo para pasar puedePublicar() sin depender del template (no
// hace falta renderizar ni cargar columnistas/páginas del backend para
// probar la rama de programación) — mismo patrón que nota-prensa-crear.spec.ts.
function llenarColumnaValida(comp: ColumnaCrear): void {
  comp.columnistaId.set('c1')
  comp.titulo.set('Un título')
  comp.cuerpoHtml.set('<p>Un cuerpo</p>')
  comp.selectedPaginaIds.set(new Set(['p1']))
}

describe('ColumnaCrear', () => {
  let fixture: ComponentFixture<ColumnaCrear>
  let comp: ColumnaCrear
  let httpMock: HttpTestingController

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ColumnaCrear],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents()

    fixture = TestBed.createComponent(ColumnaCrear)
    comp = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    // No detectChanges(): estos tests ejercitan guardar() directamente, sin
    // renderizar el template ni disparar ngOnInit (que pediría GET a
    // columnistas y páginas).
    // El flag de producción (R6) está en false — estos tests ejercitan la
    // rama de programación, así que la prenden acá. `readonly` es solo
    // chequeo de compilación, así que `as any` alcanza para pisarla en runtime.
    ;(comp as any).programacionHabilitada = true
  })

  afterEach(() => {
    httpMock.verify()
  })

  it('en modo programar manda la ventana al crear', () => {
    llenarColumnaValida(comp)
    comp.modo.set('programar')
    comp.ventana.set({ inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' })

    comp.guardar()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas`)
    expect(req.request.body.programar_inicio).toBe('2026-09-23T18:00:00-04:00')
    req.flush({ _id: 'k1' })
  })

  it('en modo programar sin ventana no se puede publicar', () => {
    llenarColumnaValida(comp)
    comp.modo.set('programar')
    comp.ventana.set(null)

    expect(comp.puedePublicar()).toBeFalse()

    comp.guardar()
    httpMock.expectNone(`${environment.apiUrl}/columnas`)
  })

  it('en modo ahora no manda ventana aunque haya una', () => {
    llenarColumnaValida(comp)
    comp.ventana.set({ inicio: 'x', fin: 'y' })

    comp.guardar()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas`)
    expect(req.request.body.programar_inicio).toBeUndefined()
    req.flush({ _id: 'k1' })
  })

  it('con el flag de programación apagado, no manda programar_* aunque modo sea programar con ventana', () => {
    ;(comp as any).programacionHabilitada = false
    llenarColumnaValida(comp)
    comp.modo.set('programar')
    comp.ventana.set({ inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' })

    comp.guardar()

    const req = httpMock.expectOne(`${environment.apiUrl}/columnas`)
    expect(req.request.body.programar_inicio).toBeUndefined()
    expect(req.request.body.programar_fin).toBeUndefined()
    req.flush({ _id: 'k1' })
  })

  it('no renderiza el bloque de Publicar ahora / Programar con el flag apagado', () => {
    ;(comp as any).programacionHabilitada = false
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/columnistas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/paginas?modo=wordpress`).flush([])

    expect(fixture.nativeElement.querySelector('#col-modo-programar')).toBeNull()
  })

  it('renderiza el bloque de Publicar ahora / Programar con el flag prendido', () => {
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/columnistas`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/paginas?modo=wordpress`).flush([])

    expect(fixture.nativeElement.querySelector('#col-modo-programar')).not.toBeNull()
  })
})
