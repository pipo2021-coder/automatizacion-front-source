import { HttpErrorResponse } from '@angular/common/http'
import { Component, Input, OnDestroy, OnInit, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap'
import { Columnista } from '@/app/types'
import { ColumnistasService } from '@core/services/columnistas.service'
import { validarFoto } from './validar-foto'

/**
 * Alta y edición de un columnista.
 *
 * Es un componente y no un `ng-template` local (como sí lo son los modales de
 * paginas-listado) porque lo abren dos pantallas: este listado y el "+ Nuevo
 * columnista" de la pantalla de crear columna.
 */
@Component({
  selector: 'app-columnista-modal',
  imports: [FormsModule],
  template: `
    <div class="modal-header">
      <h5 class="modal-title">{{ esEdicion ? 'Editar columnista' : 'Nuevo columnista' }}</h5>
      <button type="button" class="btn-close" (click)="modal.dismiss()"></button>
    </div>

    <div class="modal-body">
      @if (errorGeneral()) {
      <div class="alert alert-danger">{{ errorGeneral() }}</div>
      }

      <div class="mb-3">
        <label class="form-label" for="columnista-nombre">Nombre <span class="text-danger">*</span></label>
        <input
          id="columnista-nombre"
          type="text"
          class="form-control"
          [class.is-invalid]="errorNombre()"
          [(ngModel)]="nombre"
          [disabled]="guardando()"
          placeholder="Ana Pérez"
        />
        @if (errorNombre()) {
        <div class="invalid-feedback d-block">{{ errorNombre() }}</div>
        }
      </div>

      <div class="mb-3">
        <label class="form-label" for="columnista-cargo">Cargo</label>
        <input
          id="columnista-cargo"
          type="text"
          class="form-control"
          [(ngModel)]="cargo"
          [disabled]="guardando()"
          placeholder="Analista política"
        />
      </div>

      <div class="mb-3">
        <label class="form-label" for="columnista-bio">Bio</label>
        <textarea id="columnista-bio" class="form-control" rows="3" [(ngModel)]="bio" [disabled]="guardando()"></textarea>
      </div>

      <div class="mb-2">
        <label class="form-label" for="columnista-foto">Foto</label>
        <div class="d-flex align-items-center gap-3">
          @if (previewUrl()) {
          <img
            [src]="previewUrl()"
            alt=""
            class="rounded-circle flex-shrink-0"
            style="width: 72px; height: 72px; object-fit: cover"
          />
          }
          <input
            id="columnista-foto"
            type="file"
            class="form-control"
            accept="image/png,image/jpeg,image/webp"
            [disabled]="guardando()"
            (change)="elegirFoto($event)"
          />
        </div>
        @if (errorFoto()) {
        <div class="invalid-feedback d-block">{{ errorFoto() }}</div>
        }
        <div class="form-text">
          PNG, JPG o WEBP, hasta 10 MB. Con 300×300 px alcanza: cada sitio la muestra como círculo chico. Una foto muy
          panorámica puede cortar la cara.
        </div>
        @if (esEdicion) {
        <div class="form-text">Si no eliges una foto nueva, se mantiene la que ya tiene.</div>
        }
      </div>
    </div>

    <div class="modal-footer">
      <button type="button" class="btn btn-light" [disabled]="guardando()" (click)="modal.dismiss()">Cancelar</button>
      <button type="button" class="btn btn-primary" [disabled]="!nombre.trim() || guardando()" (click)="guardar()">
        @if (guardando()) {
        <span class="spinner-border spinner-border-sm me-1"></span>
        }
        {{ esEdicion ? 'Guardar cambios' : 'Crear columnista' }}
      </button>
    </div>
  `,
  styles: ``,
})
export class ColumnistaModal implements OnInit, OnDestroy {
  /** null = alta. Con un columnista, el formulario arranca precargado. */
  @Input() columnista: Columnista | null = null

  nombre = ''
  cargo = ''
  bio = ''
  foto: File | null = null

  previewUrl = signal<string | null>(null)
  errorFoto = signal('')
  errorNombre = signal('')
  errorGeneral = signal('')
  guardando = signal(false)

  constructor(
    public modal: NgbActiveModal,
    private columnistas: ColumnistasService
  ) {}

  get esEdicion(): boolean {
    return this.columnista !== null
  }

  ngOnInit(): void {
    if (!this.columnista) return
    this.nombre = this.columnista.nombre
    this.cargo = this.columnista.cargo ?? ''
    this.bio = this.columnista.bio ?? ''
  }

  elegirFoto(event: Event): void {
    const archivo = (event.target as HTMLInputElement).files?.[0]
    if (!archivo) return

    const error = validarFoto(archivo)
    this.errorFoto.set(error ?? '')
    if (error) return

    this.revocarPreview()
    this.foto = archivo
    this.previewUrl.set(URL.createObjectURL(archivo))
  }

  guardar(): void {
    if (!this.nombre.trim() || this.guardando()) return

    this.guardando.set(true)
    this.errorNombre.set('')
    this.errorGeneral.set('')

    // En edición los vacíos SÍ viajan: es la única forma de borrar un cargo o
    // una bio que ya estaban cargados. En un alta no tiene sentido mandar
    // campos vacíos.
    const cargo = this.cargo.trim()
    const bio = this.bio.trim()
    const datos = {
      nombre: this.nombre.trim(),
      ...(cargo || this.esEdicion ? { cargo } : {}),
      ...(bio || this.esEdicion ? { bio } : {}),
      ...(this.foto ? { foto: this.foto } : {}),
    }

    const peticion = this.columnista
      ? this.columnistas.actualizar(this.columnista._id, datos)
      : this.columnistas.crear(datos)

    peticion.subscribe({
      next: (columnista) => this.modal.close(columnista),
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false)
        // 409: el identificador remoto se deriva del nombre, así que dos
        // nombres que se normalizan igual chocan ("José Ñuflo" vs "Jose
        // Nuflo"). El mensaje del backend ya está redactado para mostrar.
        if (e.status === 409) this.errorNombre.set(e.error?.message ?? 'Ya existe un columnista con un nombre equivalente.')
        else this.errorGeneral.set('No se pudo guardar. Vuelve a intentarlo.')
      },
    })
  }

  ngOnDestroy(): void {
    this.revocarPreview()
  }

  private revocarPreview(): void {
    const anterior = this.previewUrl()
    if (anterior) URL.revokeObjectURL(anterior)
    this.previewUrl.set(null)
  }
}
