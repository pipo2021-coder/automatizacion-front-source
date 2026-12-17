import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, signal } from '@angular/core'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PortadasService } from '@core/services/portadas.service'
import { EdicionPortada } from '@/app/types'
import { fechaLarga } from '../portada-tablero/portada-tablero-format'

// Ediciones ya enviadas del medio. No hay previsualización de días pasados
// (el preview es siempre del día en curso): acá solo están los archivos que
// ya salieron.
@Component({
  selector: 'app-portada-historial',
  imports: [RouterLink, PageBreadcrumb],
  templateUrl: './portada-historial.html',
  styles: ``,
})
export class PortadaHistorial implements OnInit {
  paginaId = ''
  ediciones = signal<EdicionPortada[]>([])
  loading = signal(true)
  error = signal('')

  readonly fechaLarga = fechaLarga

  // Qué edición se está bajando, para deshabilitar su botón sin congelar la
  // fila entera.
  bajando = signal<string | null>(null)

  // Los `*_path` del historial son rutas de disco del SERVIDOR. La pantalla
  // los ponía en un `href` directo, así que el botón navegaba a una ruta
  // relativa del frontend y no abría nada. Hay que pedir el binario con el
  // Bearer y abrirlo desde un object URL.
  // `_id` está tipado como opcional, y el endpoint lo necesita en la ruta: si
  // no viene, no hay nada que abrir. Los botones ya se esconden en ese caso;
  // esto es la segunda defensa.
  abrirArchivo(edicion: EdicionPortada, formato: 'jpg' | 'pdf'): void {
    const id = edicion._id
    if (!id) return
    this.bajando.set(id + formato)
    this.error.set('')
    this.portadas.archivoDeEdicion(this.paginaId, id, formato).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob)
        window.open(url, '_blank', 'noopener')
        // No se revoca al toque: la pestaña nueva todavía no lo leyó. Un
        // minuto alcanza de sobra y evita filtrar el blob para siempre.
        setTimeout(() => URL.revokeObjectURL(url), 60_000)
        this.bajando.set(null)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(
          err.status === 404
            ? `Esa edición no tiene ${formato.toUpperCase()} guardado, o el archivo ya no está en el servidor.`
            : 'No se pudo abrir el archivo.',
        )
        this.bajando.set(null)
      },
    })
  }

  constructor(
    private portadas: PortadasService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.paginaId = this.route.snapshot.paramMap.get('paginaId') ?? ''
    this.portadas.historial(this.paginaId).subscribe({
      next: (ediciones) => {
        this.ediciones.set(ediciones)
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.status === 404 ? 'Este medio no tiene portadas enviadas.' : 'No se pudo cargar el historial.')
        this.loading.set(false)
      },
    })
  }
}
