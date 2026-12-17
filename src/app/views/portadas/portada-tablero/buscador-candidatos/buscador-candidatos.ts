import { HttpErrorResponse } from '@angular/common/http'
import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { NotaImagen } from '@app/components/nota-imagen/nota-imagen'
import { PortadasService } from '@core/services/portadas.service'
import { CandidatoPortada } from '@/app/types'

// Busca notas del día para fijar en un espacio.
//
// Ante un 404 muestra "todavía no disponible" en vez de un error crudo: el
// endpoint existe desde el 2026-08-04, pero mover y liberar no dependen de él
// y el tablero tiene que seguir usable si alguna instancia va atrasada.
@Component({
  selector: 'app-buscador-candidatos',
  imports: [FormsModule, NotaImagen],
  templateUrl: './buscador-candidatos.html',
  styles: ``,
})
export class BuscadorCandidatos implements OnInit {
  @Input({ required: true }) paginaId!: string
  @Input({ required: true }) posicion!: number
  @Output() elegido = new EventEmitter<string>()

  texto = signal('')
  resultados = signal<CandidatoPortada[]>([])
  loading = signal(false)
  error = signal('')
  noDisponible = signal(false)

  constructor(private portadas: PortadasService) {}

  ngOnInit(): void {
    this.buscar()
  }

  buscar(): void {
    this.loading.set(true)
    this.error.set('')
    this.noDisponible.set(false)

    const q = this.texto().trim()
    this.portadas.candidatos(this.paginaId, q || undefined).subscribe({
      next: (candidatos) => {
        this.resultados.set(candidatos)
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.resultados.set([])
        this.loading.set(false)
        if (err.status === 404) this.noDisponible.set(true)
        else this.error.set('No se pudieron buscar notas.')
      },
    })
  }
}
