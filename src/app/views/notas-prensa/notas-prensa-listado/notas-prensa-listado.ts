import { DatePipe } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, TemplateRef, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterLink } from '@angular/router'
import { NgbDropdownModule, NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap'
import { CustomPagination } from '@app/components/custom-pagination/custom-pagination'
import { FiltroRegiones } from '@app/components/filtro-regiones/filtro-regiones'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginaAvatar } from '@app/components/pagina-avatar/pagina-avatar'
import { CATEGORIAS_WORDPRESS, NotasPrensaService } from '@core/services/notas-prensa.service'
import { TAMANO_PAGINA, paginaValida, paginar, rangoTexto } from '@core/paginacion'
import { regionesDisponiblesDe } from '@core/paginas-region-filtro'
import { PaginasService } from '@core/services/paginas.service'
import { DestinoWordpress, NotaPrensaResumen, Pagina } from '@/app/types'
import { DatosPagina, OrigenNota, filtrarNotas, hayFiltrosActivos, origenDeNota } from './notas-prensa-listado-filtro'
import { categoriaBadgeClass } from '../categorias-color'

const LARGO_MAX_TITULO = 80

// Cuántos avatares de página se muestran en la fila antes de resumir el
// resto en un "+N" — una nota puede ir a decenas de páginas y la columna
// tiene que seguir siendo legible.
const MAX_AVATARES = 4

@Component({
  selector: 'app-notas-prensa-listado',
  imports: [DatePipe, FormsModule, RouterLink, NgbDropdownModule, CustomPagination, FiltroRegiones, Icon, PageBreadcrumb, PaginaAvatar],
  templateUrl: './notas-prensa-listado.html',
  styles: ``,
})
export class NotasPrensaListado implements OnInit {
  readonly categorias = CATEGORIAS_WORDPRESS
  readonly maxAvatares = MAX_AVATARES

  notas = signal<NotaPrensaResumen[]>([])
  paginas = signal<Pagina[]>([])
  loading = signal(true)
  error = signal('')

  // Filtros del listado (client-side — el backend devuelve todas las notas
  // en un GET, ver notas-prensa-listado-filtro.ts).
  texto = signal('')
  paginaId = signal('')
  regionesSeleccionadas = signal<Set<string>>(new Set())
  estado = signal<'' | 'procesando' | 'completo' | 'error'>('')
  categoriaSlug = signal('')
  origen = signal<'' | OrigenNota>('')

  private readonly categoriaLabelPorSlug = new Map(CATEGORIAS_WORDPRESS.map((c) => [c.slug, c.label]))

  paginasPorId = computed(() => new Map(this.paginas().map((p) => [p._id, p])))

  regionesDisponibles = computed(() => regionesDisponiblesDe(this.paginas()))

  // Solo las páginas que alguna nota usa — no tiene sentido ofrecer en el
  // filtro una página sin ninguna nota publicada.
  paginasConNotas = computed(() => {
    const usadas = new Set(this.notas().flatMap((n) => n.paginas_ids))
    return this.paginas().filter((p) => usadas.has(p._id))
  })

  private filtros = computed(() => ({
    texto: this.texto(),
    paginaId: this.paginaId(),
    regiones: this.regionesSeleccionadas(),
    estado: this.estado(),
    categoriaSlug: this.categoriaSlug(),
    origen: this.origen(),
  }))

  // El separador manual/scraper solo tiene sentido si el backend manda de
  // dónde salió la nota (campo `origen`, o `reescribir_ia` como señal
  // indirecta). Si ninguna nota lo trae, se esconde en vez de mostrar un
  // filtro que no filtraría nada — ver docs/backend-request-notas-prensa-origen.md.
  hayOrigenConocido = computed(() => this.notas().some((n) => origenDeNota(n) !== null))

  conteoPorOrigen = computed(() => {
    const notas = this.notas()
    return {
      usuario: notas.filter((n) => origenDeNota(n) === 'usuario').length,
      scraper: notas.filter((n) => origenDeNota(n) === 'scraper').length,
    }
  })

  origenDe(nota: NotaPrensaResumen): OrigenNota | null {
    return origenDeNota(nota)
  }

  categoriaBadgeClass(slug: string): string {
    return categoriaBadgeClass(slug)
  }

  notasFiltradas = computed(() => {
    const datos = new Map<string, DatosPagina>(this.paginas().map((p) => [p._id, { nombre: p.nombre, region: p.region }]))
    return filtrarNotas(this.notas(), this.filtros(), datos)
  })

  hayFiltros = computed(() => hayFiltrosActivos(this.filtros()))

  // Paginación client-side (ver core/paginacion.ts). paginaValida() corrige
  // la página cuando un filtro achica el listado y la actual queda vacía —
  // sin eso, filtrar estando en la página 3 mostraba una tabla en blanco.
  readonly tamanoPagina = TAMANO_PAGINA
  pagina = signal(1)

  paginaActual = computed(() => paginaValida(this.pagina(), this.notasFiltradas().length, this.tamanoPagina))

  notasPaginadas = computed(() => paginar(this.notasFiltradas(), this.paginaActual(), this.tamanoPagina))

  rango = computed(() => rangoTexto(this.paginaActual(), this.notasFiltradas().length, this.tamanoPagina))

  constructor(
    private notasPrensaService: NotasPrensaService,
    private paginasService: PaginasService,
    private modal: NgbModal
  ) {}

  ngOnInit(): void {
    this.cargarNotas()
    this.cargarPaginas()
  }

  private cargarNotas(): void {
    this.loading.set(true)
    this.error.set('')

    this.notasPrensaService.listar().subscribe({
      next: (notas) => {
        this.notas.set(notas)
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set('No se pudieron cargar las notas de prensa. Vuelve a intentarlo más tarde.')
        this.loading.set(false)
      },
    })
  }

  // Las páginas solo alimentan los avatares y los filtros — si el request
  // falla, el listado sigue siendo usable (se muestra el conteo en vez de
  // los avatares y los filtros por página/región no aparecen).
  private cargarPaginas(): void {
    this.paginasService.getPaginasModoWordpress().subscribe({
      next: (paginas) => this.paginas.set(paginas),
      error: () => this.paginas.set([]),
    })
  }

  reintentar(): void {
    this.cargarNotas()
    this.cargarPaginas()
  }

  // --- Acciones por fila -------------------------------------------------
  //
  // El listado no trae los destinos (solo destinos_resumen con conteos), así
  // que los links a cada publicación se piden bajo demanda al abrir el menú
  // de una nota: un GET /notas-prensa/:id, solo de esa fila.

  destinosPorNota = signal<Map<string, DestinoWordpress[]>>(new Map())
  cargandoDestinosIds = signal<Set<string>>(new Set())

  destinosDe(notaId: string): DestinoWordpress[] {
    return this.destinosPorNota().get(notaId) ?? []
  }

  publicadosDe(notaId: string): DestinoWordpress[] {
    return this.destinosDe(notaId).filter((d) => d.estado === 'publicado' && !!d.wp_post_url)
  }

  cargandoDestinos(notaId: string): boolean {
    return this.cargandoDestinosIds().has(notaId)
  }

  // Se dispara al abrir el dropdown. Cachea por nota: reabrirlo no vuelve a
  // pedir, salvo que se haya cerrado con un error.
  cargarDestinosSiHaceFalta(notaId: string): void {
    if (this.destinosPorNota().has(notaId) || this.cargandoDestinos(notaId)) return

    this.cargandoDestinosIds.update((ids) => new Set(ids).add(notaId))

    this.notasPrensaService.obtener(notaId).subscribe({
      next: ({ destinos }) => {
        this.destinosPorNota.update((mapa) => new Map(mapa).set(notaId, destinos))
        this.quitarDeCargando(notaId)
      },
      error: () => this.quitarDeCargando(notaId),
    })
  }

  private quitarDeCargando(notaId: string): void {
    this.cargandoDestinosIds.update((ids) => {
      const siguiente = new Set(ids)
      siguiente.delete(notaId)
      return siguiente
    })
  }

  nombrePagina(paginaId: string): string {
    return this.paginasPorId().get(paginaId)?.nombre ?? 'Página desconocida'
  }

  // Abre cada publicación en su propia pestaña. El navegador puede bloquear
  // las que van después de la primera si tiene el bloqueador de popups
  // activo — por eso el menú deja abrirlas de a una también.
  abrirTodasLasPublicaciones(notaId: string): void {
    for (const destino of this.publicadosDe(notaId)) {
      window.open(destino.wp_post_url, '_blank', 'noopener')
    }
  }

  // --- Eliminar ----------------------------------------------------------
  //
  // El backend solo sabe borrar la nota COMPLETA (DELETE /notas-prensa/:id
  // borra el post en cada sitio donde esté publicado). No existe una ruta
  // para borrar la publicación de una sola página — verificado contra la
  // API: esa ruta devuelve 404 mientras que las demás dan 401. Por eso el
  // modal muestra la lista de páginas afectadas en vez de dejar elegir una.

  notaAEliminar = signal<NotaPrensaResumen | null>(null)
  eliminando = signal(false)
  eliminarError = signal('')
  private modalRef: NgbModalRef | null = null

  abrirConfirmEliminar(nota: NotaPrensaResumen, tpl: TemplateRef<unknown>): void {
    this.notaAEliminar.set(nota)
    this.eliminarError.set('')
    this.cargarDestinosSiHaceFalta(nota._id)
    this.modalRef = this.modal.open(tpl, { centered: true })
  }

  cerrarConfirmEliminar(): void {
    this.modalRef?.dismiss()
    this.modalRef = null
    this.notaAEliminar.set(null)
  }

  confirmarEliminar(): void {
    const nota = this.notaAEliminar()
    if (!nota || this.eliminando()) return

    this.eliminando.set(true)
    this.eliminarError.set('')

    this.notasPrensaService.eliminar(nota._id).subscribe({
      next: ({ resultadosPorPagina }) => {
        this.eliminando.set(false)

        // La nota se borra igual aunque algún sitio falle: avisamos cuáles
        // quedaron con el post publicado para poder limpiarlos a mano.
        const fallidas = resultadosPorPagina.filter((r) => !r.borrado)
        this.notas.update((actuales) => actuales.filter((n) => n._id !== nota._id))
        this.cerrarConfirmEliminar()

        if (fallidas.length) {
          const nombres = fallidas.map((f) => this.nombrePagina(f.paginaId)).join(', ')
          this.avisoEliminacion.set(`La nota se eliminó, pero el post sigue publicado en: ${nombres}. Revisa esos sitios a mano.`)
        } else {
          this.avisoEliminacion.set('')
        }
      },
      error: (err: HttpErrorResponse) => {
        this.eliminando.set(false)
        this.eliminarError.set(
          err.status === 409
            ? 'Hay una página publicándose en este momento. Espera a que termine e inténtalo de nuevo.'
            : 'No se pudo eliminar la nota. Vuelve a intentarlo.'
        )
      },
    })
  }

  avisoEliminacion = signal('')

  descartarAvisoEliminacion(): void {
    this.avisoEliminacion.set('')
  }

  // --- Despublicar una página suelta -------------------------------------
  //
  // Alternativa granular al borrado completo: retira el post de un solo
  // sitio y deja el resto intacto. El destino queda 'despublicado' y se
  // puede republicar desde el detalle de la nota.

  despublicandoIds = signal<Set<string>>(new Set())
  despublicarError = signal('')

  estaDespublicando(destinoId: string): boolean {
    return this.despublicandoIds().has(destinoId)
  }

  despublicar(notaId: string, destinoId: string): void {
    if (this.estaDespublicando(destinoId)) return

    this.despublicarError.set('')
    this.despublicandoIds.update((ids) => new Set(ids).add(destinoId))

    this.notasPrensaService.despublicar(notaId, destinoId).subscribe({
      next: (actualizado) => {
        this.destinosPorNota.update((mapa) => {
          const siguiente = new Map(mapa)
          siguiente.set(notaId, (siguiente.get(notaId) ?? []).map((d) => (d._id === destinoId ? actualizado : d)))
          return siguiente
        })
        this.ajustarResumen(notaId)
        this.quitarDeDespublicando(destinoId)
      },
      error: (err: HttpErrorResponse) => {
        this.quitarDeDespublicando(destinoId)
        this.despublicarError.set(
          err.status === 409
            ? 'Esa página se está publicando en este momento. Espera a que termine.'
            : err.status === 400
              ? 'Esa página no tiene un post publicado para retirar.'
              : err.status === 502
                ? 'WordPress no pudo borrar el post. Sigue publicado — puedes intentarlo otra vez.'
                : 'No se pudo despublicar. Vuelve a intentarlo.'
        )
      },
    })
  }

  // El listado no se recarga entero después de despublicar: se recalculan
  // los conteos de esa nota con los destinos ya cargados, para que el badge
  // de la fila deje de decir que sigue publicada ahí.
  private ajustarResumen(notaId: string): void {
    const destinos = this.destinosDe(notaId)
    if (!destinos.length) return

    const cuenta = (estado: DestinoWordpress['estado']) => destinos.filter((d) => d.estado === estado).length

    this.notas.update((actuales) =>
      actuales.map((nota) =>
        nota._id === notaId
          ? {
              ...nota,
              destinos_resumen: {
                programado: cuenta('programado'),
                pendiente: cuenta('pendiente'),
                publicando: cuenta('publicando'),
                publicado: cuenta('publicado'),
                error: cuenta('error'),
                despublicado: cuenta('despublicado'),
              },
            }
          : nota
      )
    )
  }

  private quitarDeDespublicando(destinoId: string): void {
    this.despublicandoIds.update((ids) => {
      const siguiente = new Set(ids)
      siguiente.delete(destinoId)
      return siguiente
    })
  }

  limpiarFiltros(): void {
    this.texto.set('')
    this.paginaId.set('')
    this.regionesSeleccionadas.set(new Set())
    this.estado.set('')
    this.categoriaSlug.set('')
    this.origen.set('')
  }

  paginasDe(nota: NotaPrensaResumen): Pagina[] {
    const porId = this.paginasPorId()
    return nota.paginas_ids.map((id) => porId.get(id)).filter((p): p is Pagina => !!p)
  }

  paginasVisiblesDe(nota: NotaPrensaResumen): Pagina[] {
    return this.paginasDe(nota).slice(0, MAX_AVATARES)
  }

  // Cuántas páginas quedaron fuera de los avatares visibles. Cuenta sobre
  // paginas_ids (no sobre las resueltas) para no mentir si alguna página ya
  // no está en el GET /paginas?modo=wordpress.
  paginasRestantesDe(nota: NotaPrensaResumen): number {
    return Math.max(0, nota.paginas_ids.length - MAX_AVATARES)
  }

  nombresDe(nota: NotaPrensaResumen): string {
    const nombres = this.paginasDe(nota).map((p) => p.nombre)
    const noResueltas = nota.paginas_ids.length - nombres.length
    if (noResueltas > 0) nombres.push(`y ${noResueltas} más`)
    return nombres.join(', ')
  }

  tituloTruncado(titulo: string): string {
    if (titulo.length <= LARGO_MAX_TITULO) return titulo
    return titulo.slice(0, LARGO_MAX_TITULO).trimEnd() + '…'
  }

  categoriaLabel(slug: string): string {
    return this.categoriaLabelPorSlug.get(slug) ?? slug
  }

  estadoBadgeClass(estado: NotaPrensaResumen['estado_general']): string {
    return estado === 'completo' ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-warning'
  }
}
