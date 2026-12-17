import { DatePipe } from '@angular/common'
import { Component, OnInit, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterLink } from '@angular/router'
import { CustomPagination } from '@app/components/custom-pagination/custom-pagination'
import { FotoColumnista } from '@app/components/foto-columnista/foto-columnista'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { TAMANO_PAGINA, paginaValida, paginar, rangoTexto } from '@core/paginacion'
import { ColumnasService } from '@core/services/columnas.service'
import { ColumnistasService } from '@core/services/columnistas.service'
import { PaginasService } from '@core/services/paginas.service'
import { ColumnaResumen, Columnista, DestinoColumna, Pagina } from '@/app/types'
import { SegmentoProgreso, filtrarColumnas, segmentosDeProgreso, textoDeProgreso } from './columnas-listado-filtro'

// Color y etiqueta de cada estado en la barra de progreso de una fila.
// 'programado' comparte el tono info de 'publicando' (misma familia:
// "va a pasar / está pasando"), pero con menor opacidad — dos segmentos
// adyacentes de la barra con el MISMO 'bg-info' se funden visualmente y
// esconden el corte entre programado y publicando.
const COLOR_ESTADO: Record<DestinoColumna['estado'], string> = {
  publicado: 'bg-success',
  publicando: 'bg-info',
  pendiente: 'bg-secondary',
  programado: 'bg-info bg-opacity-50',
  error: 'bg-danger',
  despublicado: 'bg-warning',
}

const ETIQUETA_ESTADO: Record<DestinoColumna['estado'], string> = {
  publicado: 'publicadas',
  publicando: 'publicando',
  pendiente: 'en cola',
  programado: 'programadas',
  error: 'con error',
  despublicado: 'despublicadas',
}

/**
 * Listado de columnas de opinión (brief sección 3).
 *
 * Sin WebSocket acá a propósito: la barra por fila se pinta con el
 * `destinos_resumen` que ya vino en el GET, y el progreso fino en vivo vive
 * en el detalle. Un socket abierto en el listado obligaría a recomponer
 * conteos por fila para ganar poco.
 */
@Component({
  selector: 'app-columnas-listado',
  imports: [DatePipe, FormsModule, RouterLink, Icon, PageBreadcrumb, FotoColumnista, CustomPagination],
  templateUrl: './columnas-listado.html',
  styles: ``,
})
export class ColumnasListado implements OnInit {
  columnas = signal<ColumnaResumen[]>([])
  columnistas = signal<Columnista[]>([])
  paginas = signal<Pagina[]>([])

  cargando = signal(true)
  error = signal('')
  busqueda = signal('')

  readonly tamanoPagina = TAMANO_PAGINA
  pagina = signal(1)

  nombresPorColumnista = computed(() => new Map(this.columnistas().map((c) => [c._id, c.nombre])))
  paginasPorId = computed(() => new Map(this.paginas().map((p) => [p._id, p.nombre])))

  filtradas = computed(() => filtrarColumnas(this.columnas(), this.busqueda(), this.nombresPorColumnista()))
  paginaActual = computed(() => paginaValida(this.pagina(), this.filtradas().length, this.tamanoPagina))
  visibles = computed(() => paginar(this.filtradas(), this.paginaActual(), this.tamanoPagina))
  rango = computed(() => rangoTexto(this.paginaActual(), this.filtradas().length, this.tamanoPagina))

  constructor(
    private servicio: ColumnasService,
    private columnistasService: ColumnistasService,
    private paginasService: PaginasService
  ) {}

  // Cada carga tiene su propio error: que falle la de columnistas o la de
  // páginas deja el listado usable igual, con un nombre de reemplazo.
  ngOnInit(): void {
    this.servicio.listar().subscribe({
      next: (columnas) => {
        this.columnas.set(columnas)
        this.cargando.set(false)
      },
      error: () => {
        this.error.set('No se pudieron cargar las columnas. Vuelve a intentarlo más tarde.')
        this.cargando.set(false)
      },
    })

    this.columnistasService.listar().subscribe({
      next: (columnistas) => this.columnistas.set(columnistas),
      error: () => this.columnistas.set([]),
    })

    this.paginasService.getPaginasModoWordpress().subscribe({
      next: (paginas) => this.paginas.set(paginas),
      error: () => this.paginas.set([]),
    })
  }

  nombreColumnista(columnistaId: string): string {
    return this.nombresPorColumnista().get(columnistaId) ?? 'Columnista desconocido'
  }

  nombresDeMedios(columna: ColumnaResumen): string {
    const nombres = columna.paginas_ids.map((id) => this.paginasPorId().get(id) ?? 'Medio desconocido')
    return nombres.join(', ')
  }

  segmentos(columna: ColumnaResumen): SegmentoProgreso[] {
    return segmentosDeProgreso(columna.destinos_resumen)
  }

  progreso(columna: ColumnaResumen): string {
    return textoDeProgreso(columna.destinos_resumen, columna.paginas_ids.length)
  }

  colorDe(estado: DestinoColumna['estado']): string {
    return COLOR_ESTADO[estado]
  }

  detalleDe(segmento: SegmentoProgreso): string {
    return `${segmento.cantidad} ${ETIQUETA_ESTADO[segmento.estado]}`
  }
}
