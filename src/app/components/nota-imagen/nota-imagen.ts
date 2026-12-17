import { Component, Input, OnChanges, OnDestroy, signal } from '@angular/core'
import { Icon } from '@app/components/icon/icon'
import { NotasPrensaService } from '@core/services/notas-prensa.service'

// Miniatura de la foto de una nota de prensa.
//
// El backend no expone la imagen como URL: `imagenPath` es una ruta interna
// (/shared/uploads/...) que da 404 desde el navegador. Se baja por
// GET /notas-prensa/:id/imagen con Bearer y se arma un objectURL, igual que
// el resto de los binarios de la app.
@Component({
  selector: 'app-nota-imagen',
  imports: [Icon],
  template: `
    <div
      class="rounded bg-body-secondary d-flex align-items-center justify-content-center flex-shrink-0 overflow-hidden"
      [style.width.px]="ancho"
      [style.height.px]="alto"
    >
      @if (url()) {
      <img [src]="url()" alt="" class="w-100 h-100" style="object-fit: cover" />
      } @else if (fallo()) {
      <span class="text-muted" style="font-size: 0.62rem">sin foto</span>
      } @else {
      <span class="placeholder w-100 h-100 d-block"></span>
      }
    </div>
  `,
  styles: ``,
})
export class NotaImagen implements OnChanges, OnDestroy {
  @Input({ required: true }) notaId!: string
  @Input() ancho = 64
  @Input() alto = 44

  url = signal<string | null>(null)
  fallo = signal(false)

  constructor(private notas: NotasPrensaService) {}

  ngOnChanges(): void {
    this.revocar()
    this.url.set(null)
    this.fallo.set(false)
    if (!this.notaId) return

    this.notas.imagen(this.notaId).subscribe({
      next: (blob) => this.url.set(URL.createObjectURL(blob)),
      // 404 = la nota no tiene foto. No es un error que valga la pena gritar.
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
