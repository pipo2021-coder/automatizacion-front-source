import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterLink } from '@angular/router'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginasService } from '@core/services/paginas.service'
import { Pagina } from '@/app/types'
import { FORMATOS } from '../linea-grafica-editor/linea-grafica-editor'

// Pantalla de entrada al editor de capas, enlazada directo desde el menú.
//
// Existe porque el editor necesita DOS datos para abrirse (qué medio y qué
// formato) y un ítem de menú no puede saberlos. Antes se llegaba haciendo
// clic en un badge de 15px dentro del listado de línea gráfica: funcionaba,
// pero nadie lo encontraba — el usuario lo reportó al probarlo por primera
// vez ("no veo el módulo").
//
// Muestra SOLO las páginas que ya tienen línea gráfica configurada, que es
// el mismo criterio de `getPaginas()`. Abrir el editor de una página sin
// configurar da un 404 explicado, pero no sirve para trabajar: ofrecerla acá
// sería mandar a la gente a una pared.
@Component({
  selector: 'app-capas-inicio',
  imports: [FormsModule, PageBreadcrumb, RouterLink],
  templateUrl: './capas-inicio.html',
  styles: ``,
})
export class CapasInicio implements OnInit {
  paginas = signal<Pagina[]>([])
  cargando = signal(true)
  error = signal('')
  busqueda = signal('')

  formatos = FORMATOS

  visibles = computed(() => {
    const q = this.busqueda().trim().toLowerCase()
    if (!q) return this.paginas()
    return this.paginas().filter((p) => p.nombre.toLowerCase().includes(q))
  })

  constructor(private paginasService: PaginasService) {}

  ngOnInit(): void {
    this.paginasService.getPaginas().subscribe({
      next: (ps) => {
        this.paginas.set(ps)
        this.cargando.set(false)
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(e.error?.message || e.message || 'No se pudieron cargar las páginas')
        this.cargando.set(false)
      },
    })
  }

  // Qué formatos tiene realmente configurados esta página. Los botones de un
  // formato ausente se muestran apagados en vez de esconderse: así se ve de
  // un vistazo qué le falta a cada medio.
  tieneFormato(pagina: Pagina, formato: string): boolean {
    return (pagina.overlay_formats ?? []).some((f) => f.aspect_ratio === formato)
  }
}
