import { HttpErrorResponse } from '@angular/common/http'
import { Component, inject, signal } from '@angular/core'
import { NgbActiveModal, NgbModal } from '@ng-bootstrap/ng-bootstrap'
import { Observable, finalize } from 'rxjs'
import { VentanaProgramacion } from '@app/components/ventana-programacion/ventana-programacion'
import { Conflicto, mensajeErrorProgramacion } from '@/app/core/programacion/errores'
import { Ventana } from '@/app/core/programacion/ventana'

export interface OpcionesProgramar<T> {
  titulo: string
  cantidad: number
  permiteHoraExacta?: boolean
  inicial?: Ventana | null
  textoConfirmar?: string
  accion: (v: Ventana) => Observable<T>
}

/**
 * Modal único de programar/reprogramar (Meta, notas, columnas). Ejecuta la
 * acción él mismo para poder mostrar un 400 sin cerrarse. Un 409 lo cierra
 * con { conflicto: true }: el padre refresca su listado.
 */
@Component({
  selector: 'app-programar-modal',
  imports: [VentanaProgramacion],
  template: `
    <div class="modal-header">
      <h5 class="modal-title">{{ opciones.titulo }}</h5>
      <button type="button" class="btn-close" aria-label="Cerrar" (click)="activo.dismiss()"></button>
    </div>
    <div class="modal-body">
      <app-ventana-programacion
        [cantidad]="opciones.cantidad"
        [permiteHoraExacta]="opciones.permiteHoraExacta ?? false"
        [inicial]="opciones.inicial ?? null"
        (ventana)="ventana.set($event)"
      />
      @if (error()) {
      <div class="alert alert-danger py-2 fs-sm mt-3 mb-0">{{ error() }}</div>
      }
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-light" [disabled]="enviando()" (click)="activo.dismiss()">Cancelar</button>
      <button type="button" class="btn btn-primary" [disabled]="!ventana() || enviando()" (click)="confirmar()">
        @if (enviando()) {
        <span class="spinner-border spinner-border-sm me-1"></span>
        }
        {{ opciones.textoConfirmar ?? 'Programar' }}
      </button>
    </div>
  `,
})
export class ProgramarModal {
  activo = inject(NgbActiveModal)

  opciones!: OpcionesProgramar<unknown>
  ventana = signal<Ventana | null>(null)
  enviando = signal(false)
  error = signal('')

  confirmar(): void {
    const v = this.ventana()
    if (!v || this.enviando()) return
    this.enviando.set(true)
    this.error.set('')
    this.opciones
      .accion(v)
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: (resultado) => this.activo.close(resultado),
        error: (e: HttpErrorResponse) => {
          if (e.status === 409) {
            this.activo.close({ conflicto: true } satisfies Conflicto)
            return
          }
          this.error.set(mensajeErrorProgramacion(e))
        },
      })
  }
}

export function abrirProgramarModal<T>(modal: NgbModal, opciones: OpcionesProgramar<T>): Promise<T | Conflicto | null> {
  const ref = modal.open(ProgramarModal, { centered: true })
  ref.componentInstance.opciones = opciones
  return ref.result.then(
    (r: T | Conflicto) => r,
    () => null
  )
}
