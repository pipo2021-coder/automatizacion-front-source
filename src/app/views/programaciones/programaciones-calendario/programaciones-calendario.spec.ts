import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { Router, provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { ItemProgramado } from '@/app/types'
import { ProgramacionesCalendario } from './programaciones-calendario'

describe('ProgramacionesCalendario', () => {
  let fixture: ComponentFixture<ProgramacionesCalendario>
  let comp: ProgramacionesCalendario
  let httpMock: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProgramacionesCalendario],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    })
    fixture = TestBed.createComponent(ProgramacionesCalendario)
    comp = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    comp.lunes.set('2026-09-21')
    fixture.detectChanges()
  })

  const reqMes = () => httpMock.expectOne((r) => r.url === `${environment.apiUrl}/programaciones`)

  it('pide el rango de la grilla del mes una sola vez', () => {
    const req = reqMes()
    expect(req.request.params.get('desde')).toBe('2026-08-31T00:00:00-04:00')
    req.flush([])
  })

  it('cambiar de semana dentro del mismo mes no vuelve a pedir', () => {
    reqMes().flush([])
    comp.semanaSiguiente()
    fixture.detectChanges()
    httpMock.expectNone((r) => r.url === `${environment.apiUrl}/programaciones`)
    expect(comp.lunes()).toBe('2026-09-28')
  })

  it('pasar a una semana de otro mes pide la grilla nueva', () => {
    reqMes().flush([])
    comp.semanaSiguiente()
    comp.semanaSiguiente() // 2026-10-05
    fixture.detectChanges()
    expect(reqMes().request.params.get('desde')).toBe('2026-09-28T00:00:00-04:00')
  })

  it('una respuesta vieja que llega después de la nueva no la pisa (mes stale)', () => {
    const viejo = reqMes()

    comp.semanaSiguiente()
    comp.semanaSiguiente() // otro mes -> dispara una segunda carga sin haber flusheado la primera
    fixture.detectChanges()

    const nuevo = reqMes()
    nuevo.flush([])
    viejo.flush([{ _id: 'x' }] as unknown as ItemProgramado[])

    expect(comp.items()).toEqual([])
  })

  it('404 muestra "todavía no disponible"', () => {
    reqMes().flush(null, { status: 404, statusText: 'Not Found' })
    expect(comp.error()).toBe('La programación todavía no está disponible en el servidor.')
  })

  it('abrir un grupo navega al padre', () => {
    reqMes().flush([])
    const router = TestBed.inject(Router)
    spyOn(router, 'navigate')
    comp.abrir({ tipo: 'columna', padreId: 'c1' })
    expect(router.navigate).toHaveBeenCalledWith(['/columnas', 'c1'])
  })
})
