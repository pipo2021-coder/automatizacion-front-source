import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, TemplateRef, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterLink } from '@angular/router'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginaAvatar } from '@app/components/pagina-avatar/pagina-avatar'
import { PaginasService } from '@core/services/paginas.service'
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap'
import { AspectRatio, LineaGraficaResultado, Pagina } from '@/app/types'

type Filtro = 'todas' | 'completas' | 'incompletas' | 'sin-fuente'
type EstadoFormato = 'habilitado' | 'incompleto' | 'sin-subir'

const MAX_ZIP_BYTES = 50 * 1024 * 1024

const ASPECT_RATIOS: AspectRatio[] = ['vertical', 'horizontal', 'square']

const FORMATO_LABEL: Record<AspectRatio, string> = {
  vertical: 'Vertical',
  horizontal: 'Horizontal',
  square: 'Cuadrado',
}

const FORMATO_LETRA: Record<AspectRatio, string> = {
  vertical: 'V',
  horizontal: 'H',
  square: 'C',
}

const ESTADO_FORMATO_LABEL: Record<EstadoFormato, string> = {
  habilitado: 'Habilitado',
  incompleto: 'Incompleto',
  'sin-subir': 'Sin subir',
}

@Component({
  selector: 'app-paginas-listado',
  imports: [FormsModule, Icon, PageBreadcrumb, PaginaAvatar, RouterLink],
  templateUrl: './paginas-listado.html',
  styles: ``,
})
export class PaginasListado implements OnInit {
  readonly aspectRatios = ASPECT_RATIOS

  paginas = signal<Pagina[]>([])
  loading = signal(true)
  error = signal('')

  searchTerm = signal('')
  filtroActivo = signal<Filtro>('todas')

  // Resultados de subidas exitosas en ESTA sesión, por _id de página — el
  // backend no expone un endpoint para reconsultar "qué se subió recién",
  // así que la única fuente de verdad post-upload es la respuesta del
  // propio POST (sección 5.8/13.2 del the project notes). Vive acá (screen 1) para
  // que las chips de la tabla se actualicen sin volver a pedir /paginas.
  resultadosPorPagina = signal<Map<string, LineaGraficaResultado>>(new Map())

  // Estado del panel de subida (screen 2 / modal).
  paginaEnGestion = signal<Pagina | null>(null)
  archivoZip = signal<File | null>(null)
  validacionError = signal('')
  submitError = signal('')
  subiendo = signal(false)

  private modalRef: NgbModalRef | null = null

  totalCount = computed(() => this.paginas().length)
  completasCount = computed(() => this.paginas().filter((p) => this.esPaginaCompleta(p)).length)
  incompletasCount = computed(() => this.paginas().filter((p) => !this.esPaginaCompleta(p)).length)
  sinFuenteCount = computed(() => this.paginas().filter((p) => !this.fontPathActual(p)).length)

  paginasFiltradas = computed(() => {
    const term = this.searchTerm().trim().toLowerCase()
    const filtro = this.filtroActivo()

    return this.paginas().filter((p) => {
      if (term && !p.nombre.toLowerCase().includes(term)) return false
      if (filtro === 'completas' && !this.esPaginaCompleta(p)) return false
      if (filtro === 'incompletas' && this.esPaginaCompleta(p)) return false
      if (filtro === 'sin-fuente' && this.fontPathActual(p)) return false
      return true
    })
  })

  // Resultado de la última subida en sesión para la página que está abierta
  // en el panel — null si todavía no se subió nada para ella en esta sesión.
  resultadoActual = computed(() => {
    const pagina = this.paginaEnGestion()
    if (!pagina) return null
    return this.resultadosPorPagina().get(pagina._id) ?? null
  })

  constructor(
    private paginasService: PaginasService,
    private modalService: NgbModal
  ) {}

  ngOnInit(): void {
    this.cargarPaginas()
  }

  cargarPaginas(): void {
    this.loading.set(true)
    this.error.set('')

    this.paginasService.getPaginasIncluirIncompletas().subscribe({
      next: (paginas) => {
        this.paginas.set(paginas)
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false)
        if (err.status === 403) {
          this.error.set('No tienes permiso para ver esta sección.')
        } else {
          this.error.set('No se pudieron cargar las páginas. Vuelve a intentarlo más tarde.')
        }
      },
    })
  }

  subtituloPagina(pagina: Pagina): string | null {
    const partes = [pagina.region, pagina.linea_editorial].filter((v): v is string => !!v)
    return partes.length > 0 ? partes.join(' · ') : null
  }

  nombreArchivo(path: string | undefined): string | null {
    if (!path) return null
    const partes = path.split('/')
    return partes[partes.length - 1] || null
  }

  // Misma prioridad que estadoFormato(): la fuente puede haber cambiado en
  // una subida de esta sesión (resultado.fontPath) antes de que overlay_
  // formats/font_path del GET inicial se entere.
  fontPathActual(pagina: Pagina): string | undefined {
    return this.resultadosPorPagina().get(pagina._id)?.fontPath || pagina.font_path
  }

  formatoLabel(ar: AspectRatio): string {
    return FORMATO_LABEL[ar]
  }

  formatoLetra(ar: AspectRatio): string {
    return FORMATO_LETRA[ar]
  }

  // Estado de la chip por formato en la tabla del listado (sección 13.2).
  // Prioridad: resultado de subida de esta sesión primero (es más reciente
  // que el GET inicial), y recién si no hay resultado cacheado se cae a lo
  // que ya trae overlay_formats.
  estadoFormato(pagina: Pagina, ar: AspectRatio): EstadoFormato {
    const resultado = this.resultadosPorPagina().get(pagina._id)
    if (resultado?.formatosHabilitados.includes(ar)) return 'habilitado'
    if (resultado?.formatosIncompletos.includes(ar)) return 'incompleto'
    if (this.tieneFormatoActual(pagina, ar)) return 'habilitado'
    return 'sin-subir'
  }

  chipClass(estado: EstadoFormato): string {
    switch (estado) {
      case 'habilitado':
        return 'bg-success-subtle text-success'
      case 'incompleto':
        return 'bg-warning-subtle text-warning'
      default:
        return 'bg-secondary-subtle text-secondary'
    }
  }

  chipTitle(ar: AspectRatio, estado: EstadoFormato): string {
    return `${this.formatoLabel(ar)}: ${ESTADO_FORMATO_LABEL[estado]}`
  }

  // Columna "Estado actual" del panel de subida (sección 13.3) — a
  // propósito NO usa resultadosPorPagina: antes del primer upload de la
  // sesión solo puede decir habilitado/sin subir, nunca "incompleto" (eso
  // recién aparece en la columna de "Resultado", tras un upload).
  tieneFormatoActual(pagina: Pagina, ar: AspectRatio): boolean {
    return pagina.overlay_formats.some((f) => f.aspect_ratio === ar)
  }

  // A propósito usa estadoFormato() (que prioriza el resultado de esta
  // sesión) y no tieneFormatoActual() a secas — si no, subir el último
  // formato que faltaba dejaba la página marcada "incompleta" en los
  // contadores/filtro hasta el próximo GET /paginas, aunque la chip
  // individual ya mostrara "habilitado".
  private esPaginaCompleta(pagina: Pagina): boolean {
    return ASPECT_RATIOS.every((ar) => this.estadoFormato(pagina, ar) === 'habilitado')
  }

  gestionar(pagina: Pagina, contenido: TemplateRef<unknown>): void {
    this.paginaEnGestion.set(pagina)
    this.archivoZip.set(null)
    this.validacionError.set('')
    this.submitError.set('')

    this.modalRef = this.modalService.open(contenido, { size: 'lg', centered: true, scrollable: true })
    this.modalRef.result.then(
      () => this.onModalCerrado(),
      () => this.onModalCerrado()
    )
  }

  cerrarModal(): void {
    this.modalRef?.dismiss()
  }

  private onModalCerrado(): void {
    this.paginaEnGestion.set(null)
    this.archivoZip.set(null)
    this.validacionError.set('')
    this.submitError.set('')
    this.modalRef = null
  }

  onZipSelected(event: Event): void {
    const input = event.target as HTMLInputElement
    this.setZipFile(input.files?.[0] ?? null)
    input.value = ''
  }

  onDropZip(event: DragEvent): void {
    event.preventDefault()
    const file = event.dataTransfer?.files?.[0]
    if (file) {
      this.setZipFile(file)
    }
  }

  onDragOverZip(event: DragEvent): void {
    event.preventDefault()
  }

  quitarZip(): void {
    this.archivoZip.set(null)
    this.validacionError.set('')
  }

  private setZipFile(file: File | null): void {
    this.validacionError.set('')

    if (!file) {
      this.archivoZip.set(null)
      return
    }

    if (!file.name.toLowerCase().endsWith('.zip')) {
      this.validacionError.set('El archivo debe ser un .zip (no se aceptan .rar ni otros formatos).')
      this.archivoZip.set(null)
      return
    }

    if (file.size > MAX_ZIP_BYTES) {
      this.validacionError.set('El archivo supera el máximo permitido (50MB).')
      this.archivoZip.set(null)
      return
    }

    this.archivoZip.set(file)
  }

  formatFileSize(bytes: number): string {
    const kb = bytes / 1024
    const mb = kb / 1024
    if (mb >= 1) return `${mb.toFixed(2)} MB`
    return `${kb.toFixed(2)} KB`
  }

  fontPreviewSrc(resultado: LineaGraficaResultado): string {
    return `data:image/png;base64,${resultado.fontPreviewBase64}`
  }

  subirZip(): void {
    const pagina = this.paginaEnGestion()
    const archivo = this.archivoZip()

    if (!pagina || !archivo) {
      this.validacionError.set('Elige un archivo .zip para subir.')
      return
    }

    this.subiendo.set(true)
    this.submitError.set('')

    this.paginasService.subirLineaGrafica(pagina._id, archivo).subscribe({
      next: (resultado) => {
        this.subiendo.set(false)
        this.resultadosPorPagina.update((m) => new Map(m).set(pagina._id, resultado))
        // Se limpia el dropzone para dejar el panel listo por si el admin
        // quiere subir enseguida el formato que quedó pendiente — el panel
        // NO se cierra solo (regla explícita de la sección 13.3).
        this.archivoZip.set(null)
      },
      error: (err: HttpErrorResponse) => {
        this.subiendo.set(false)
        this.submitError.set(this.mensajeErrorUpload(err))
      },
    })
  }

  private mensajeErrorUpload(err: HttpErrorResponse): string {
    if (err.status === 400) {
      const mensaje = Array.isArray(err.error?.message) ? err.error.message.join(', ') : err.error?.message
      return mensaje || 'El archivo no es válido. Verifica que sea un .zip con el contenido esperado.'
    }
    if (err.status === 403) {
      return 'No tienes permiso para modificar la línea gráfica de esta página.'
    }
    if (err.status === 404) {
      return 'Esta página ya no existe. Cierra el panel y actualiza el listado.'
    }
    if (err.status === 500) {
      return err.error?.message || 'No se pudo generar la vista previa de la fuente. Vuelve a intentarlo.'
    }
    return 'Ocurrió un error inesperado. Intenta de nuevo.'
  }
}
