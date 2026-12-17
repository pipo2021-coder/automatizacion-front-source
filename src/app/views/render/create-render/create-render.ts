import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, effect, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { FiltroRegiones } from '@app/components/filtro-regiones/filtro-regiones'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginaAvatar } from '@app/components/pagina-avatar/pagina-avatar'
import { PaginasService } from '@core/services/paginas.service'
import { aplicarCambioDeRegiones, diffRegiones, filtrarPorRegiones, regionesDisponiblesDe } from '@core/paginas-region-filtro'
import { TrabajosService } from '@core/services/trabajos.service'
import { TrabajosProgresoService } from '@core/services/trabajos-progreso.service'
import { validarUrlOrigen } from '@core/url-origen'
import { AspectRatio, Pagina } from '@/app/types'

@Component({
  selector: 'app-create-render',
  imports: [FormsModule, FiltroRegiones, Icon, PageBreadcrumb, PaginaAvatar],
  templateUrl: './create-render.html',
  styles: ``,
})
export class CreateRender implements OnInit {
  contexto = signal('')
  tono = signal<'serio' | 'informal'>('informal')

  paginas = signal<Pagina[]>([])
  loadingPaginas = signal(true)
  paginasError = signal('')

  // Origen del contenido a renderizar: archivo subido o link de un post
  // (TikTok/FB/IG, solo video). Regla dura: archivo XOR link — cambiar de
  // modo limpia el otro (ver setOrigen()).
  origen = signal<'archivo' | 'link'>('archivo')
  url = signal('')
  urlValida = computed(() => validarUrlOrigen(this.url()).valida)

  selectedFile = signal<File | null>(null)
  selectedPaginaIds = signal<Set<string>>(new Set())

  formatoDetectado = signal<AspectRatio | null>(null)
  detectandoFormato = signal(false)

  // Dimensiones/duración del archivo leídas en el navegador antes de subir
  // — se mandan a job-detail vía state del router al crear el trabajo, para
  // poder mostrar esa info ahí sin depender de un endpoint que la exponga
  // (no existe: el backend no permite reconsultar el input ya guardado).
  dimensionesDetectadas = signal<{ width: number; height: number; duracion?: number } | null>(null)
  mostrarTodasLasPaginas = signal(false)

  // Solo tiene efecto cuando formatoDetectado() no es 'vertical' — el
  // toggle ni se muestra si el archivo ya es vertical (ver create-render.html).
  forzarVertical = signal(false)

  // Único filtro editorial: región, acumulativo (ver core/paginas-region-filtro.ts).
  regionesSeleccionadas = signal<Set<string>>(new Set())

  // Valor previo del signal de arriba, para saber qué región se sumó o se
  // sacó en cada cambio (el effect necesita el delta, no el set entero).
  private regionesPrevias = new Set<string>()

  validationError = signal('')
  submitError = signal('')
  submitting = signal(false)

  // region es opcional en el backend — páginas cargadas antes de que
  // existiera el campo no lo van a tener. Si ninguna página lo tiene
  // poblado, no tiene sentido mostrar el filtro.
  regionesDisponibles = computed(() => regionesDisponiblesDe(this.paginas()))

  // Cuando hay un formato detectado y el usuario no pidió ver todas, solo
  // mostramos las páginas que soportan ese formato — evita elegir una
  // página incompatible y enterarse recién con el 400 del backend. El
  // filtro de región se combina con AND encima de ese (las regiones entre
  // sí sí se suman con OR).
  paginasFiltradas = computed(() => {
    const formato = this.formatoDetectado()

    const porFormato = this.paginas().filter(
      (p) => !formato || this.mostrarTodasLasPaginas() || p.overlay_formats.some((f) => f.aspect_ratio === formato)
    )

    return filtrarPorRegiones(porFormato, this.regionesSeleccionadas())
  })

  constructor(
    private paginasService: PaginasService,
    private trabajosService: TrabajosService,
    private trabajosProgresoService: TrabajosProgresoService,
    private router: Router
  ) {
    // Sumar una región marca sus páginas; sacarla las desmarca. Solo se
    // toca el delta, así que lo que el usuario tildó/destildó a mano en
    // otras regiones queda intacto.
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

    // Si el filtro oculta una página ya elegida (cambió el archivo, o se
    // desactivó "mostrar todas"), la sacamos de la selección para no
    // enviar un _id que el usuario ya no ve en la lista.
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
    this.paginasService.getPaginas().subscribe({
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

  // "Seleccionar todas" opera sobre las páginas visibles (paginasFiltradas),
  // no sobre paginas() completo — con un filtro activo, todos = todas las
  // que matchean ese filtro, no las que están ocultas.
  todasSeleccionadas(): boolean {
    const visibles = this.paginasFiltradas()
    return visibles.length > 0 && visibles.every((p) => this.selectedPaginaIds().has(p._id))
  }

  toggleTodas(checked: boolean): void {
    this.selectedPaginaIds.set(checked ? new Set(this.paginasFiltradas().map((p) => p._id)) : new Set())
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement
    this.setFile(input.files?.[0] ?? null)
  }

  onDrop(event: DragEvent): void {
    event.preventDefault()
    const file = event.dataTransfer?.files?.[0]
    if (file) {
      this.setFile(file)
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault()
  }

  removeFile(): void {
    this.setFile(null)
  }

  // Archivo XOR link: pasar a 'link' limpia el archivo (y su detección de
  // formato); volver a 'archivo' limpia la url pegada.
  setOrigen(origen: 'archivo' | 'link'): void {
    this.origen.set(origen)
    if (origen === 'link') {
      this.setFile(null)
    } else {
      this.url.set('')
    }
  }

  soportaFormatoDetectado(pagina: Pagina): boolean {
    const formato = this.formatoDetectado()
    if (!formato) return true
    return pagina.overlay_formats.some((f) => f.aspect_ratio === formato)
  }

  private setFile(file: File | null): void {
    this.selectedFile.set(file)
    this.formatoDetectado.set(null)
    this.dimensionesDetectadas.set(null)
    this.forzarVertical.set(false)

    if (!file) return

    this.detectandoFormato.set(true)
    this.detectarDimensiones(file)
      .then(({ width, height, duracion }) => {
        this.formatoDetectado.set(this.clasificarFormato(width, height))
        this.dimensionesDetectadas.set({ width, height, duracion })
      })
      .catch(() => {
        // No pudimos leer las dimensiones (archivo corrupto, formato raro,
        // etc.) — no bloqueamos el flujo, el backend valida igual al crear.
      })
      .finally(() => this.detectandoFormato.set(false))
  }

  private detectarDimensiones(file: File): Promise<{ width: number; height: number; duracion?: number }> {
    const url = URL.createObjectURL(file)

    if (file.type.startsWith('video/')) {
      return new Promise((resolve, reject) => {
        const video = document.createElement('video')
        video.preload = 'metadata'
        video.onloadedmetadata = () => {
          resolve({ width: video.videoWidth, height: video.videoHeight, duracion: video.duration })
          URL.revokeObjectURL(url)
        }
        video.onerror = () => {
          reject(new Error('No se pudo leer el video'))
          URL.revokeObjectURL(url)
        }
        video.src = url
      })
    }

    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => {
        resolve({ width: img.naturalWidth, height: img.naturalHeight })
        URL.revokeObjectURL(url)
      }
      img.onerror = () => {
        reject(new Error('No se pudo leer la imagen'))
        URL.revokeObjectURL(url)
      }
      img.src = url
    })
  }

  private clasificarFormato(width: number, height: number): AspectRatio {
    const ratio = width / height
    if (ratio > 1.2) return 'horizontal'
    if (ratio < 0.8) return 'vertical'
    return 'square'
  }

  formatoLabel(formato: AspectRatio): string {
    const labels: Record<AspectRatio, string> = { vertical: 'Vertical', horizontal: 'Horizontal', square: 'Cuadrado' }
    return labels[formato]
  }

  formatoIcon(formato: AspectRatio): string {
    const icons: Record<AspectRatio, string> = { vertical: 'rectangle-vertical', horizontal: 'rectangle-horizontal', square: 'square' }
    return icons[formato]
  }

  formatFileSize(bytes: number): string {
    const kb = bytes / 1024
    const mb = kb / 1024
    const gb = mb / 1024

    if (gb >= 1) return `${gb.toFixed(2)} GB`
    if (mb >= 1) return `${mb.toFixed(2)} MB`
    return `${kb.toFixed(2)} KB`
  }

  onSubmit(): void {
    this.validationError.set('')
    this.submitError.set('')

    if (this.origen() === 'link') {
      this.onSubmitDesdeUrl()
      return
    }

    const archivo = this.selectedFile()
    const paginasIds = Array.from(this.selectedPaginaIds())
    const contexto = this.contexto().trim()

    if (!archivo) {
      this.validationError.set('Sube un archivo de video o imagen.')
      return
    }

    if (paginasIds.length === 0) {
      this.validationError.set('Elige al menos una página.')
      return
    }

    if (!contexto) {
      this.validationError.set('Describe el contexto de la noticia.')
      return
    }

    this.submitting.set(true)

    // El toggle solo se muestra (y solo tiene efecto) cuando el archivo no
    // fue detectado como vertical — si igual llegara true con un archivo
    // vertical, el backend lo ignora sin error (parte del contrato).
    const modoRender = this.formatoDetectado() !== 'vertical' && this.forzarVertical() ? 'ventana' : undefined
    const tono = this.tono() === 'serio' ? 'serio' : undefined

    this.trabajosService.crearTrabajo(archivo, contexto, paginasIds, modoRender, tono).subscribe({
      next: (trabajo) => {
        this.submitting.set(false)
        this.trabajosProgresoService.registrarTrabajoNuevo(trabajo)

        const dimensiones = this.dimensionesDetectadas()
        this.router.navigate(['/trabajos', trabajo._id], {
          state: {
            archivoInfo: {
              width: dimensiones?.width,
              height: dimensiones?.height,
              duracion: dimensiones?.duracion,
              size: archivo.size,
            },
          },
        })
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false)

        if (err.status === 400) {
          const message = Array.isArray(err.error?.message) ? err.error.message.join(', ') : err.error?.message
          this.submitError.set(message || 'El archivo no es válido o supera el tamaño máximo permitido (500MB).')
        } else if (err.status === 503) {
          this.submitError.set('El servidor no pudo encolar el trabajo (servicio de colas caído). El trabajo no se creó — puedes reintentar.')
        } else {
          this.submitError.set('Ocurrió un error inesperado. Inténtalo de nuevo.')
        }
      },
    })
  }

  private onSubmitDesdeUrl(): void {
    const url = this.url().trim()
    const paginasIds = Array.from(this.selectedPaginaIds())
    const contexto = this.contexto().trim()

    if (!url || !this.urlValida()) {
      this.validationError.set('El link debe ser de TikTok, Facebook o Instagram.')
      return
    }

    if (paginasIds.length === 0) {
      this.validationError.set('Elige al menos una página.')
      return
    }

    if (!contexto) {
      this.validationError.set('Describe el contexto de la noticia.')
      return
    }

    this.submitting.set(true)

    // En modo link no hay detección de formato en el cliente — el toggle
    // se muestra siempre (ver create-render.html), y el backend lo ignora
    // sin error si el video descargado ya es vertical (mismo contrato que
    // el flujo de archivo).
    const modoRender = this.forzarVertical() ? 'ventana' : undefined
    const tono = this.tono() === 'serio' ? 'serio' : undefined

    this.trabajosService.crearTrabajoDesdeUrl(url, contexto, paginasIds, modoRender, tono).subscribe({
      next: (trabajo) => {
        this.submitting.set(false)
        this.trabajosProgresoService.registrarTrabajoNuevo(trabajo)
        this.router.navigate(['/trabajos', trabajo._id])
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false)

        if (err.status === 400) {
          const message = Array.isArray(err.error?.message) ? err.error.message.join(', ') : err.error?.message
          this.submitError.set(message || 'El link no es válido o no se pudo procesar.')
        } else if (err.status === 503) {
          this.submitError.set('El servidor no pudo encolar el trabajo (servicio de colas caído). El trabajo no se creó — puedes reintentar.')
        } else {
          this.submitError.set('Ocurrió un error inesperado. Inténtalo de nuevo.')
        }
      },
    })
  }
}
