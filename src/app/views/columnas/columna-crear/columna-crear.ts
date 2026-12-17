import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, effect, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { NgbModal } from '@ng-bootstrap/ng-bootstrap'
import { EditorColumna } from '@app/components/editor-columna/editor-columna'
import { normalizarEspaciosHtml } from '@app/components/editor-columna/html-permitido'
import { FiltroRegiones } from '@app/components/filtro-regiones/filtro-regiones'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginaAvatar } from '@app/components/pagina-avatar/pagina-avatar'
import { VentanaProgramacion } from '@app/components/ventana-programacion/ventana-programacion'
import { aplicarCambioDeRegiones, diffRegiones, filtrarPorRegiones, regionesDisponiblesDe } from '@core/paginas-region-filtro'
import { ColumnasService } from '@core/services/columnas.service'
import { ColumnistasService } from '@core/services/columnistas.service'
import { PaginasService } from '@core/services/paginas.service'
import { Columnista, Pagina } from '@/app/types'
import { Ventana } from '@/app/core/programacion/ventana'
import { environment } from '@/environments/environment'
import { ColumnistaModal } from '../columnistas-listado/columnista-modal'
import { ValoresColumna, construirCambiosColumna, cuerpoTieneTexto } from './columna-crear-format'

/**
 * Crear y editar una columna (brief sección 3). Un solo componente para las
 * dos rutas: el modo lo decide la presencia de `:id`.
 *
 * El columnista es obligatorio del lado del cliente a propósito: WordPress
 * acepta un artículo de opinión sin columnista y devuelve 201, y ese artículo
 * se publica SIN FIRMA, que es justo lo que este módulo existe para evitar.
 */
@Component({
  selector: 'app-columna-crear',
  imports: [FormsModule, RouterLink, EditorColumna, FiltroRegiones, Icon, PageBreadcrumb, PaginaAvatar, VentanaProgramacion],
  templateUrl: './columna-crear.html',
  styles: ``,
})
export class ColumnaCrear implements OnInit {
  columnaId = signal<string | null>(null)

  titulo = signal('')
  cuerpoHtml = signal('')
  extracto = signal('')
  columnistaId = signal('')

  columnistas = signal<Columnista[]>([])
  paginas = signal<Pagina[]>([])
  loadingPaginas = signal(true)
  paginasError = signal('')
  selectedPaginaIds = signal<Set<string>>(new Set())

  cargando = signal(false)
  guardando = signal(false)
  error = signal('')

  // Programación al crear (brief §3.4): 'ahora' publica de inmediato
  // (comportamiento actual), 'programar' exige una ventana válida. En
  // edición no aplica — solo se puede programar al crear la columna.
  modo = signal<'ahora' | 'programar'>('ahora')
  ventana = signal<Ventana | null>(null)
  // Se llena solo en edición, cuando algún destino está publicando: el
  // backend responde 409 a cualquier PATCH mientras eso pase.
  bloqueadoPorPublicacion = signal(false)

  // Ruling R6: POST /columnas ignora en silencio programar_inicio/
  // programar_fin hoy (DTO con whitelist) — la columna se publicaría de
  // inmediato aunque el usuario haya elegido "Programar". Hasta que el
  // backend soporte brief §3.4, el bloque no se muestra y crear() nunca
  // manda esos campos, sin importar en qué `modo` haya quedado el signal.
  readonly programacionHabilitada = environment.programacionHabilitada

  // Filtro acumulativo por región, igual que crear render y notas de prensa
  // (ver core/paginas-region-filtro.ts).
  regionesSeleccionadas = signal<Set<string>>(new Set())
  private regionesPrevias = new Set<string>()

  // Valores tal como los devolvió el backend: la base para saber qué cambió.
  private guardados: ValoresColumna = { columnistaId: '', titulo: '', cuerpoHtml: '', extracto: '' }

  regionesDisponibles = computed(() => regionesDisponiblesDe(this.paginas()))
  paginasFiltradas = computed(() => filtrarPorRegiones(this.paginas(), this.regionesSeleccionadas()))

  esEdicion = computed(() => this.columnaId() !== null)

  columnistasActivos = computed(() => this.columnistas().filter((c) => c.activo))

  // En edición los medios no se tocan: el PATCH no acepta paginas_ids.
  paginasElegidas = computed(() => this.paginas().filter((p) => this.selectedPaginaIds().has(p._id)))

  puedePublicar = computed(
    () =>
      this.columnistaId().trim().length > 0 &&
      this.titulo().trim().length > 0 &&
      cuerpoTieneTexto(this.cuerpoHtml()) &&
      (this.esEdicion() || this.selectedPaginaIds().size > 0) &&
      (this.esEdicion() || !this.programacionHabilitada || this.modo() === 'ahora' || this.ventana() !== null) &&
      !this.guardando() &&
      !this.bloqueadoPorPublicacion()
  )

  constructor(
    private servicio: ColumnasService,
    private columnistasService: ColumnistasService,
    private paginasService: PaginasService,
    private modalService: NgbModal,
    private route: ActivatedRoute,
    private router: Router
  ) {
    effect(() => {
      const actuales = this.regionesSeleccionadas()
      const { agregadas, quitadas } = diffRegiones(this.regionesPrevias, actuales)
      this.regionesPrevias = new Set(actuales)
      if (!agregadas.length && !quitadas.length) return
      if (untracked(this.esEdicion)) return

      this.selectedPaginaIds.set(
        aplicarCambioDeRegiones({
          seleccionActual: untracked(this.selectedPaginaIds),
          paginasVisibles: this.paginasFiltradas(),
          todasLasPaginas: this.paginas(),
          agregadas,
          quitadas,
        })
      )
    })

    // Si el filtro oculta una página ya elegida, sale de la selección: no se
    // manda un _id que el usuario ya no ve. En edición no aplica (la
    // selección es de solo lectura y viene del backend).
    effect(() => {
      const visibles = new Set(this.paginasFiltradas().map((p) => p._id))
      const actuales = this.selectedPaginaIds()
      if (untracked(this.esEdicion)) return

      const filtradas = new Set([...actuales].filter((id) => visibles.has(id)))
      if (filtradas.size !== actuales.size) this.selectedPaginaIds.set(filtradas)
    })
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id')
    this.columnaId.set(id)

    this.columnistasService.listar().subscribe({
      next: (columnistas) => this.columnistas.set(columnistas),
      error: () => this.columnistas.set([]),
    })

    this.paginasService.getPaginasModoWordpress().subscribe({
      next: (paginas) => {
        this.paginas.set(paginas)
        this.loadingPaginas.set(false)
      },
      error: () => {
        this.paginasError.set('No se pudieron cargar los medios. Vuelve a intentarlo más tarde.')
        this.loadingPaginas.set(false)
      },
    })

    if (id) this.cargarColumna(id)
  }

  private cargarColumna(id: string): void {
    this.cargando.set(true)
    this.servicio.obtener(id).subscribe({
      next: ({ columna, destinos }) => {
        this.titulo.set(columna.titulo)
        // Se normaliza al cargar, y `guardados` conserva el cuerpo original:
        // así una columna vieja con espacios duros aparece como modificada y
        // se repara con solo abrirla y guardar. Ver normalizarEspaciosHtml().
        this.cuerpoHtml.set(normalizarEspaciosHtml(columna.cuerpo_html))
        this.extracto.set(columna.extracto ?? '')
        this.columnistaId.set(columna.columnista_id)
        this.selectedPaginaIds.set(new Set(columna.paginas_ids))
        this.guardados = {
          columnistaId: columna.columnista_id,
          titulo: columna.titulo,
          cuerpoHtml: columna.cuerpo_html,
          extracto: columna.extracto ?? '',
        }
        this.bloqueadoPorPublicacion.set(destinos.some((d) => d.estado === 'publicando'))
        this.cargando.set(false)
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(e.status === 404 ? 'Esta columna ya no existe.' : 'No se pudo cargar la columna.')
        this.cargando.set(false)
      },
    })
  }

  abrirNuevoColumnista(): void {
    const ref = this.modalService.open(ColumnistaModal, { size: 'lg', centered: true, scrollable: true })
    ref.componentInstance.columnista = null
    ref.result.then(
      (creado: Columnista) => {
        this.columnistas.update((lista) => [...lista, creado])
        this.columnistaId.set(creado._id)
      },
      () => undefined
    )
  }

  isSelected(id: string): boolean {
    return this.selectedPaginaIds().has(id)
  }

  togglePagina(id: string, checked: boolean): void {
    const next = new Set(this.selectedPaginaIds())
    if (checked) next.add(id)
    else next.delete(id)
    this.selectedPaginaIds.set(next)
  }

  // Opera sobre las páginas visibles, no sobre paginas() completo — con un
  // filtro de región activo, "todas" = todas las de esas regiones.
  todasSeleccionadas(): boolean {
    const visibles = this.paginasFiltradas()
    return visibles.length > 0 && visibles.every((p) => this.selectedPaginaIds().has(p._id))
  }

  toggleTodas(checked: boolean): void {
    this.selectedPaginaIds.set(checked ? new Set(this.paginasFiltradas().map((p) => p._id)) : new Set())
  }

  guardar(): void {
    if (!this.puedePublicar()) return

    this.guardando.set(true)
    this.error.set('')

    const id = this.columnaId()
    if (id) this.guardarCambios(id)
    else this.crear()
  }

  private crear(): void {
    this.servicio
      .crear(
        {
          columnista_id: this.columnistaId(),
          titulo: this.titulo().trim(),
          cuerpo_html: this.cuerpoHtml(),
          paginas_ids: [...this.selectedPaginaIds()],
          ...(this.extracto().trim() ? { extracto: this.extracto().trim() } : {}),
        },
        this.programacionHabilitada && this.modo() === 'programar' ? this.ventana() ?? undefined : undefined
      )
      .subscribe({
        next: (columna) => this.router.navigate(['/columnas', columna._id]),
        error: (e: HttpErrorResponse) => this.fallo(e),
      })
  }

  private guardarCambios(id: string): void {
    const cambios = construirCambiosColumna(
      {
        columnistaId: this.columnistaId(),
        titulo: this.titulo().trim(),
        cuerpoHtml: this.cuerpoHtml(),
        extracto: this.extracto().trim(),
      },
      this.guardados
    )

    // Nada cambió: no se molesta al backend ni se re-publica de gusto.
    if (Object.keys(cambios).length === 0) {
      this.router.navigate(['/columnas', id])
      return
    }

    this.servicio.actualizar(id, cambios).subscribe({
      next: () => this.router.navigate(['/columnas', id]),
      error: (e: HttpErrorResponse) => this.fallo(e),
    })
  }

  private fallo(e: HttpErrorResponse): void {
    this.guardando.set(false)

    // 409: alguien empezó a publicar entre que se cargó la pantalla y se
    // guardó. 400: el backend nombra los medios sin sitio WordPress (no
    // debería pasar, el checklist ya los filtra, pero la UI no es la única
    // defensa).
    if (e.status === 409 || e.status === 400) {
      this.error.set(e.error?.message ?? 'No se pudo guardar la columna.')
      return
    }
    this.error.set('No se pudo guardar la columna. Vuelve a intentarlo.')
  }
}
