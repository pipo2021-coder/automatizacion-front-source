import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnDestroy, OnInit, computed, effect, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { FiltroRegiones } from '@app/components/filtro-regiones/filtro-regiones'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginaAvatar } from '@app/components/pagina-avatar/pagina-avatar'
import { VentanaProgramacion } from '@app/components/ventana-programacion/ventana-programacion'
import { CATEGORIAS_WORDPRESS, NotasPrensaService } from '@core/services/notas-prensa.service'
import { aplicarCambioDeRegiones, diffRegiones, filtrarPorRegiones, regionesDisponiblesDe } from '@core/paginas-region-filtro'
import { PaginasService } from '@core/services/paginas.service'
import { Pagina } from '@/app/types'
import { Ventana } from '@/app/core/programacion/ventana'
import { environment } from '@/environments/environment'
import { MAX_IMAGENES, RechazoImagen, paginasPorImagen, validarImagenes } from '../imagenes-nota'

@Component({
  selector: 'app-nota-prensa-crear',
  imports: [FormsModule, FiltroRegiones, Icon, PageBreadcrumb, PaginaAvatar, VentanaProgramacion],
  templateUrl: './nota-prensa-crear.html',
  styles: ``,
})
export class NotaPrensaCrear implements OnInit, OnDestroy {
  readonly categorias = CATEGORIAS_WORDPRESS

  titulo = signal('')
  cuerpo = signal('')
  extracto = signal('')
  // Módulo E: marca la nota para que entre al tablero de portada.
  // El campo del backend es `destacar_portada` (DTO con whitelist: cualquier
  // otro nombre se descarta en silencio). No hay posición deseada: el schema
  // no la tiene.
  destacarPortada = signal(false)

  // En qué espacio de la portada debería caer. Vacío = el sistema le busca
  // lugar. El campo existe en el backend desde siempre (`posicion_portada` en
  // el schema y en los dos DTO); acá no se mandaba porque un comentario de
  // este repo afirmaba que no existía.
  posicionPortada = signal<number | null>(null)
  categoriaSlug = signal(this.categorias[0].slug)

  paginas = signal<Pagina[]>([])
  loadingPaginas = signal(true)
  paginasError = signal('')
  selectedPaginaIds = signal<Set<string>>(new Set())

  // Filtro acumulativo por región, igual que crear render y publicación
  // directa (ver core/paginas-region-filtro.ts).
  regionesSeleccionadas = signal<Set<string>>(new Set())

  private regionesPrevias = new Set<string>()

  regionesDisponibles = computed(() => regionesDisponiblesDe(this.paginas()))

  paginasFiltradas = computed(() => filtrarPorRegiones(this.paginas(), this.regionesSeleccionadas()))

  // Hasta 50 imágenes: el backend las reparte round-robin entre las páginas
  // elegidas (ver imagenes-nota.ts). Elegir más archivos SUMA a la lista,
  // no la reemplaza — se pueden ir agregando de a tandas.
  imagenes = signal<File[]>([])
  previewUrls = signal<string[]>([])

  // Archivos que el navegador dejó elegir pero que no cumplen las reglas.
  // Se muestran explícitamente porque el backend los descarta sin avisar.
  rechazos = signal<RechazoImagen[]>([])

  readonly maxImagenes = MAX_IMAGENES

  // Cuántas páginas le tocan a cada imagen con el reparto round-robin —
  // deja ver el reparto antes de mandar nada.
  repartoPorImagen = computed(() => paginasPorImagen(this.imagenes().length, this.selectedPaginaIds().size))

  validationError = signal('')
  submitError = signal('')
  submitting = signal(false)

  // Programación (brief §3.3): 'ahora' publica de inmediato (comportamiento
  // actual), 'programar' exige una ventana válida antes de mandar el form.
  modo = signal<'ahora' | 'programar'>('ahora')
  ventana = signal<Ventana | null>(null)

  // Ruling R6: POST /notas-prensa ignora en silencio programar_inicio/
  // programar_fin hoy (DTO con whitelist) — la nota se publicaría de
  // inmediato aunque el usuario haya elegido "Programar". Hasta que el
  // backend soporte brief §3.3, el bloque no se muestra y el submit nunca
  // manda esos campos, sin importar en qué `modo` haya quedado el signal.
  readonly programacionHabilitada = environment.programacionHabilitada

  constructor(
    private notasPrensaService: NotasPrensaService,
    private paginasService: PaginasService,
    private router: Router
  ) {
    // Sumar una región marca sus páginas, sacarla las desmarca — solo el
    // delta, sin pisar lo que se tildó a mano.
    effect(() => {
      const actuales = this.regionesSeleccionadas()
      const { agregadas, quitadas } = diffRegiones(this.regionesPrevias, actuales)
      this.regionesPrevias = new Set(actuales)
      if (!agregadas.length && !quitadas.length) return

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

    // Si el filtro oculta una página ya elegida, la sacamos de la selección
    // para no mandar un _id que el usuario ya no ve en la lista.
    effect(() => {
      const visibles = new Set(this.paginasFiltradas().map((p) => p._id))
      const actuales = this.selectedPaginaIds()
      const filtradas = new Set([...actuales].filter((id) => visibles.has(id)))
      if (filtradas.size !== actuales.size) {
        this.selectedPaginaIds.set(filtradas)
      }
    })
  }

  ngOnInit(): void {
    this.paginasService.getPaginasModoWordpress().subscribe({
      next: (paginas) => {
        this.paginas.set(paginas)
        this.loadingPaginas.set(false)
      },
      error: () => {
        this.paginasError.set('No se pudieron cargar las páginas. Vuelve a intentarlo más tarde.')
        this.loadingPaginas.set(false)
      },
    })
  }

  ngOnDestroy(): void {
    for (const url of this.previewUrls()) URL.revokeObjectURL(url)
  }

  isSelected(id: string): boolean {
    return this.selectedPaginaIds().has(id)
  }

  togglePagina(id: string, checked: boolean): void {
    const next = new Set(this.selectedPaginaIds())
    if (checked) {
      next.add(id)
    } else {
      next.delete(id)
    }
    this.selectedPaginaIds.set(next)
  }

  // Opera sobre las páginas visibles, no sobre paginas() completo — con un
  // filtro de región activo, "todas" = todas las de esas regiones (mismo
  // criterio que create-render y publicar-directo).
  todasSeleccionadas(): boolean {
    const visibles = this.paginasFiltradas()
    return visibles.length > 0 && visibles.every((p) => this.selectedPaginaIds().has(p._id))
  }

  toggleTodas(checked: boolean): void {
    this.selectedPaginaIds.set(checked ? new Set(this.paginasFiltradas().map((p) => p._id)) : new Set())
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement
    this.agregarImagenes(Array.from(input.files ?? []))
    // Limpiamos el input para que volver a elegir el mismo archivo (después
    // de sacarlo de la lista) dispare el evento igual.
    input.value = ''
  }

  onDrop(event: DragEvent): void {
    event.preventDefault()
    this.agregarImagenes(Array.from(event.dataTransfer?.files ?? []))
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault()
  }

  private agregarImagenes(archivos: File[]): void {
    if (!archivos.length) return

    const { aceptadas, rechazos } = validarImagenes(archivos, this.imagenes())

    if (aceptadas.length) {
      this.imagenes.update((actuales) => [...actuales, ...aceptadas])
      this.previewUrls.update((actuales) => [...actuales, ...aceptadas.map((a) => URL.createObjectURL(a))])
    }

    this.rechazos.set(rechazos)
  }

  quitarImagen(indice: number): void {
    const url = this.previewUrls()[indice]
    if (url) URL.revokeObjectURL(url)

    this.imagenes.update((actuales) => actuales.filter((_, i) => i !== indice))
    this.previewUrls.update((actuales) => actuales.filter((_, i) => i !== indice))
  }

  quitarTodasLasImagenes(): void {
    for (const url of this.previewUrls()) URL.revokeObjectURL(url)
    this.imagenes.set([])
    this.previewUrls.set([])
    this.rechazos.set([])
  }

  descartarRechazos(): void {
    this.rechazos.set([])
  }

  // "3 páginas" / "1 página" / "sin páginas todavía" para el badge de cada
  // miniatura.
  etiquetaReparto(indice: number): string {
    const cuantas = this.repartoPorImagen()[indice] ?? 0
    if (cuantas === 0) return 'sin páginas'
    return cuantas === 1 ? '1 página' : `${cuantas} páginas`
  }

  formatFileSize(bytes: number): string {
    const kb = bytes / 1024
    const mb = kb / 1024
    if (mb >= 1) return `${mb.toFixed(2)} MB`
    return `${kb.toFixed(2)} KB`
  }

  onSubmit(): void {
    this.validationError.set('')
    this.submitError.set('')

    const titulo = this.titulo().trim()
    const cuerpo = this.cuerpo().trim()
    const imagenes = this.imagenes()
    const paginasIds = Array.from(this.selectedPaginaIds())

    if (!titulo) {
      this.validationError.set('Escribe un título.')
      return
    }

    if (!cuerpo) {
      this.validationError.set('Escribe el cuerpo de la nota.')
      return
    }

    if (!imagenes.length) {
      this.validationError.set('Elige al menos una imagen destacada.')
      return
    }

    if (paginasIds.length === 0) {
      this.validationError.set('Elige al menos una página.')
      return
    }

    let ventana: Ventana | undefined
    if (this.programacionHabilitada && this.modo() === 'programar') {
      const v = this.ventana()
      if (!v) {
        this.validationError.set('Elige una ventana de programación válida.')
        return
      }
      ventana = v
    }

    this.submitting.set(true)

    const extracto = this.extracto().trim()

    // prettier-ignore
    this.notasPrensaService.crear(titulo, cuerpo, this.categoriaSlug(), paginasIds, imagenes, extracto || undefined, this.destacarPortada(), ventana, this.destacarPortada() ? (this.posicionPortada() ?? undefined) : undefined).subscribe({
      next: (nota) => {
        this.submitting.set(false)
        this.router.navigate(['/notas-prensa', nota._id])
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false)

        if (err.status === 400) {
          const message = Array.isArray(err.error?.message) ? err.error.message.join(', ') : err.error?.message
          this.submitError.set(message || 'Revisa el formulario: falta la imagen, no elegiste ninguna página, o alguna página no tiene WordPress configurado.')
        } else if (err.status === 404) {
          this.submitError.set('Alguna de las páginas elegidas ya no existe. Actualiza la lista e intenta de nuevo.')
        } else {
          this.submitError.set('Ocurrió un error inesperado. Inténtalo de nuevo.')
        }
      },
    })
  }
}
