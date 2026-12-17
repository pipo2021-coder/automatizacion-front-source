import { ComponentFixture, TestBed } from '@angular/core/testing'
import { HttpErrorResponse } from '@angular/common/http'
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap'
import { of, throwError } from 'rxjs'
import { provideFlatpickrDefaults } from 'angularx-flatpickr'
import { ProgramarModal } from './programar-modal'

describe('ProgramarModal', () => {
  let active: jasmine.SpyObj<NgbActiveModal>
  let fixture: ComponentFixture<ProgramarModal>
  const ventana = { inicio: '2026-09-23T18:00:00-04:00', fin: '2026-09-23T21:00:00-04:00' }

  // Mismo workaround que ventana-programacion.spec.ts: destruir el fixture
  // sincrónicamente corre en carrera con el writeValue de NgModel dentro de
  // app-ventana-programacion y el destroy de flatpickr.
  afterEach(async () => {
    await Promise.resolve()
    await Promise.resolve()
    fixture?.destroy()
  })

  function crear(accion: () => unknown) {
    active = jasmine.createSpyObj('NgbActiveModal', ['close', 'dismiss'])
    TestBed.configureTestingModule({
      imports: [ProgramarModal],
      providers: [{ provide: NgbActiveModal, useValue: active }, provideFlatpickrDefaults()],
    })
    fixture = TestBed.createComponent(ProgramarModal)
    const comp = fixture.componentInstance
    comp.opciones = { titulo: 'Programar', cantidad: 3, accion: accion as never }
    fixture.detectChanges()
    return comp
  }

  it('confirmar ejecuta la acción y cierra con el resultado', () => {
    const comp = crear(() => of(['ok']))
    comp.ventana.set(ventana)
    comp.confirmar()
    expect(active.close).toHaveBeenCalledWith(['ok'])
  })

  it('sin ventana válida no hace nada', () => {
    const accion = jasmine.createSpy().and.returnValue(of([]))
    const comp = crear(accion)
    comp.ventana.set(null)
    comp.confirmar()
    expect(accion).not.toHaveBeenCalled()
  })

  it('400 muestra el mensaje del backend y no cierra', () => {
    const comp = crear(() => throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'Fin mínimo 18:04' } })))
    comp.ventana.set(ventana)
    comp.confirmar()
    expect(comp.error()).toBe('Fin mínimo 18:04')
    expect(active.close).not.toHaveBeenCalled()
    expect(comp.enviando()).toBeFalse()
  })

  it('409 cierra con la marca de conflicto', () => {
    const comp = crear(() => throwError(() => new HttpErrorResponse({ status: 409 })))
    comp.ventana.set(ventana)
    comp.confirmar()
    expect(active.close).toHaveBeenCalledWith({ conflicto: true })
  })
})
