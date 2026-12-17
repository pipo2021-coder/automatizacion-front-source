import { Component, DestroyRef, Input, OnChanges, OnDestroy, inject, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ColumnistasService } from '@core/services/columnistas.service'
import { iniciales } from './iniciales'

// Foto de un columnista, redonda.
//
// El backend la sirve con Authorization: Bearer, así que no es una URL
// navegable: se baja por GET /columnistas/:id/foto y se arma un objectURL,
// igual que nota-imagen. Sin foto (404) se muestran las iniciales: no se
// genera ninguna imagen.
@Component({
  selector: 'app-foto-columnista',
  imports: [],
  template: `
    <div
      class="rounded-circle bg-body-secondary d-flex align-items-center justify-content-center flex-shrink-0 overflow-hidden"
      [style.width.px]="tamano"
      [style.height.px]="tamano"
      [title]="nombre"
    >
      @if (url()) {
      <img [src]="url()" [alt]="nombre" class="w-100 h-100" style="object-fit: cover" />
      } @else if (fallo()) {
      <span class="text-muted fw-semibold" [style.font-size.px]="tamano * 0.36">{{ inicialesDelNombre() }}</span>
      } @else {
      <span class="placeholder w-100 h-100 d-block"></span>
      }
    </div>
  `,
  styles: ``,
})
export class FotoColumnista implements OnChanges, OnDestroy {
  @Input({ required: true }) columnistaId!: string
  @Input() nombre = ''
  @Input() tamano = 40

  url = signal<string | null>(null)
  fallo = signal(false)

  private readonly destroyRef = inject(DestroyRef)

  constructor(private columnistas: ColumnistasService) {}

  inicialesDelNombre(): string {
    return iniciales(this.nombre)
  }

  ngOnChanges(): void {
    this.revocar()
    this.url.set(null)
    this.fallo.set(false)
    if (!this.columnistaId) return

    // takeUntilDestroyed: sin esto, una respuesta que llega después de
    // destruir el componente crea un objectURL que ya nadie revoca.
    this.columnistas
      .foto(this.columnistaId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => this.url.set(URL.createObjectURL(blob)),
        // 404 = el columnista no tiene foto. No es un error que valga la pena
        // gritar: se cae a las iniciales.
        error: () => this.fallo.set(true),
      })
  }

  ngOnDestroy(): void {
    this.revocar()
  }

  private revocar(): void {
    const anterior = this.url()
    if (anterior) URL.revokeObjectURL(anterior)
  }
}
