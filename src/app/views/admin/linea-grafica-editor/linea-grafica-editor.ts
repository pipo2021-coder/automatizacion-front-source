import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop'
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap'
import { DatePipe } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, HostListener, OnDestroy, OnInit, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute } from '@angular/router'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PanelGeometria } from './paneles/panel-geometria'
import { PanelChip } from './paneles/panel-chip'
import { PanelContenido } from './paneles/panel-contenido'
import { PanelForma } from './paneles/panel-forma'
import { PanelGrafica } from './paneles/panel-grafica'
import { PanelImagen } from './paneles/panel-imagen'
import { PanelTextoFijo } from './paneles/panel-texto-fijo'
import { PanelZonaTexto } from './paneles/panel-zona-texto'
import { CapasService } from '@core/services/capas.service'
import { Capa, DocumentoCapas, Fuente, Pieza, ResultadoMedicion } from '@/app/types'
import { aCanonico, aPantalla, escalaPara } from './escala'
import * as historialPila from './historial'
import { indiceReal, moverEnArray } from './orden'
import { cssRelleno } from './estilos'
import * as estiloTexto from './estilos-texto'
import { Caja, TIRADORES, Tirador, redimensionar } from './geometria'
import { TOLERANCIA_PX, ajustar } from './snapping'

// Ancho en píxeles que ocupa el lienzo en pantalla. El alto sale de la
// proporción del formato, no de un valor fijo: un vertical (1080x1920) y un
// horizontal (1920x1080) tienen que verse con la misma anchura de columna y
// distinta altura, si no el editor deforma lo que muestra respecto de lo que
// el render produce.
//
// Era una constante; ahora es el valor inicial de una señal, porque el zoom
// la mueve. El zoom NO se guarda en el documento: es estado de la vista, no
// del diseño.
const ANCHO_LIENZO_BASE = 460
const ZOOM_MIN = 200
const ZOOM_MAX = 1600

// Los siete formatos que acepta el backend, en el orden en que conviene
// trabajarlos: primero los de lienzo completo, después los de ventana.
export const FORMATOS = [
  'vertical',
  'horizontal',
  'square',
  'vertical_foto',
  'ventana_horizontal',
  'ventana_square',
  'ventana_foto',
] as const

export type Formato = (typeof FORMATOS)[number]

// Editor visual de la línea gráfica de un medio, por formato.
//
// Tres reglas del backend gobiernan este componente, y romper cualquiera
// produce un editor que MIENTE sobre lo que se va a publicar:
//
// 1. Todo lo que se guarda va en coordenadas CANÓNICAS (el lienzo de
//    referencia del formato), nunca en píxeles de pantalla. La conversión
//    vive en `escala.ts` y no se hace a ojo en ningún lado de acá.
// 2. El corte de líneas y el tamaño de fuente de las capas de texto los
//    decide el backend (`medir`). Este componente los DIBUJA, no los
//    calcula.
// 3. Una capa `imagen` ubica y escala su arte, pero NO lo recorta. Por eso
//    el lienzo no dibuja ningún marco de recorte alrededor de ellas: sería
//    una promesa que el render no cumple.
@Component({
  selector: 'app-linea-grafica-editor',
  imports: [DatePipe, DragDropModule, FormsModule, NgbDropdownModule, PageBreadcrumb, PanelGeometria, PanelGrafica, PanelForma, PanelTextoFijo, PanelContenido, PanelImagen, PanelZonaTexto, PanelChip],
  templateUrl: './linea-grafica-editor.html',
  styles: `
    /* Los 8 tiradores de redimensión. Van fuera del borde de la capa (-4px)
       para que se puedan agarrar sin tapar el contenido que rodean. */
    .tirador {
      position: absolute;
      width: 8px;
      height: 8px;
      background: var(--bs-primary);
      border: 1px solid #fff;
      border-radius: 1px;
      z-index: 2;
    }
    .tirador-no { left: -4px; top: -4px; cursor: nwse-resize; }
    .tirador-n { left: calc(50% - 4px); top: -4px; cursor: ns-resize; }
    .tirador-ne { right: -4px; top: -4px; cursor: nesw-resize; }
    .tirador-o { left: -4px; top: calc(50% - 4px); cursor: ew-resize; }
    .tirador-e { right: -4px; top: calc(50% - 4px); cursor: ew-resize; }
    .tirador-so { left: -4px; bottom: -4px; cursor: nesw-resize; }
    .tirador-s { left: calc(50% - 4px); bottom: -4px; cursor: ns-resize; }
    .tirador-se { right: -4px; bottom: -4px; cursor: nwse-resize; }
  `,
})
export class LineaGraficaEditor implements OnInit, OnDestroy {
  paginaId = signal('')
  formato = signal<Formato>('vertical')

  documento = signal<DocumentoCapas | null>(null)
  piezas = signal<Pieza[]>([])
  fuentes = signal<Fuente[]>([])
  seleccionadaId = signal<string | null>(null)

  cargando = signal(true)
  guardando = signal(false)
  error = signal('')
  aviso = signal('')

  formatos = FORMATOS

  // La escala a la que se dibuja el lienzo. Sale del ancho canónico del
  // formato, así que cambia al cambiar de formato — un horizontal se ve más
  // reducido que un vertical porque su lienzo es más ancho.
  anchoLienzo = signal(ANCHO_LIENZO_BASE)

  escala = computed(() => {
    const doc = this.documento()
    if (!doc) return 1
    return escalaPara(doc.canonical_width, this.anchoLienzo())
  })

  porcentajeZoom = computed(() => Math.round(this.escala() * 100))

  altoLienzoPx = computed(() => {
    const doc = this.documento()
    if (!doc) return 0
    return Math.round(doc.canonical_height * this.escala())
  })

  anchoLienzoPx = computed(() => {
    const doc = this.documento()
    if (!doc) return 0
    return Math.round(doc.canonical_width * this.escala())
  })

  // La lista de capas se muestra al revés que el array: el índice 0 es la
  // capa de más ABAJO (la que el render dibuja primero), y en un panel de
  // capas lo de abajo va abajo.
  capasParaLista = computed(() => {
    const doc = this.documento()
    if (!doc) return []
    return [...doc.capas].reverse()
  })

  seleccionada = computed(() => {
    const id = this.seleccionadaId()
    if (!id) return null
    return this.documento()?.capas.find((c) => c.id === id) ?? null
  })

  // Fecha del último guardado a mano. Mientras exista, el `.zip` no vuelve a
  // rearmar este formato — mostrarlo evita que alguien crea que el `.zip`
  // dejó de funcionar.
  selloEdicion = computed(() => this.documento()?.capas_editadas_en ?? null)

  constructor(
    private capasService: CapasService,
    private ruta: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    const id = this.ruta.snapshot.paramMap.get('id') ?? ''
    const formato = (this.ruta.snapshot.paramMap.get('formato') ??
      'vertical') as Formato
    this.paginaId.set(id)
    this.formato.set(formato)
    this.cargar()
    this.cargarPiezas()
    this.cargarFuentes()
  }

  cargar(): void {
    this.cargando.set(true)
    this.error.set('')
    // Los ids de capa se repiten entre formatos (todos tienen 'fondo' y
    // 'logo'), así que un archivo cacheado del formato anterior se dibujaría
    // como si fuera el de éste. Se tira al cambiar de formato, no se reusa.
    this.olvidarArchivosDeCapas()
    this.capasService.obtener(this.paginaId(), this.formato()).subscribe({
      next: (doc) => {
        this.documento.set(doc)
        this.seleccionadaId.set(null)
        this.reiniciarHistorial()
        this.cargando.set(false)
        // Sin esto el editor ABRE VACÍO. Una capa de texto sin medición se
        // dibuja como caja punteada (ver el `@empty` del lienzo), y la única
        // puerta a `/medir` era tipear en "Titular de prueba": hasta que
        // alguien tocaba ese input, el diseño entero parecía no existir.
        this.medirCapasDeTexto()
        this.precargarArchivosDeCapas()
        this.registrarFuentesDelDocumento()
        this.capasGuardadas.set(doc.capas)
      },
      error: (e: HttpErrorResponse) => {
        // Un 404 acá no es un fallo del editor: es una página que todavía no
        // tiene ese formato configurado. Se dice con esas palabras, porque el
        // camino de salida (crearlo con el .zip o copiarlo de otro formato)
        // es distinto del de un error real.
        this.error.set(
          e.status === 404
            ? `Esta página todavía no tiene el formato ${this.formato()}. Se crea subiendo el .zip o copiándolo desde otro formato.`
            : this.mensajeDe(e),
        )
        this.cargando.set(false)
      },
    })
  }

  cargarPiezas(): void {
    this.capasService.listarPiezas(this.paginaId()).subscribe({
      next: (p) => {
        this.piezas.set(p)
        this.precargarPiezas(p)
        this.piezasCargadas.set(true)
        this.precargarArchivosDeCapas()
      },
      // Sin biblioteca igual hay que intentar el archivo por capa: es
      // justamente el caso de una página que nunca subió una pieza.
      error: () => {
        this.piezas.set([])
        this.piezasCargadas.set(true)
        this.precargarArchivosDeCapas()
      },
    })
  }

  // La biblioteca de fuentes es del servidor, no de la página: se pide una vez
  // y no cambia al cambiar de formato. Que venga vacía no rompe nada — el
  // select cae a mostrar solo la fuente actual.
  cargarFuentes(): void {
    this.capasService.listarFuentes(this.paginaId()).subscribe({
      // El filtro de los `._Nombre.ttf` (resource forks de macOS) vivía acá
      // como parche; desde el 2026-09-02 los descarta el backend, que es
      // donde corresponde.
      next: (f) => this.fuentes.set(f),
      error: () => this.fuentes.set([]),
    })
  }

  // Un color y un ícono por familia de capa, para distinguirlas de un vistazo
  // en el panel. Antes todas llevaban el mismo badge gris con el nombre del
  // tipo: en una pila de ocho capas había que leer palabra por palabra.
  iconoDeTipo(tipo: string): string {
    const iconos: Record<string, string> = {
      imagen: '🖼',
      forma: '⬛',
      texto_fijo: '✏️',
      contenido: '🎬',
      titulo: 'T',
      bajada: '¶',
      chip: '🏷',
    }
    return iconos[tipo] ?? '•'
  }

  claseDeTipo(tipo: string): string {
    const clases: Record<string, string> = {
      imagen: 'bg-info-subtle text-info-emphasis',
      forma: 'bg-warning-subtle text-warning-emphasis',
      texto_fijo: 'bg-primary-subtle text-primary-emphasis',
      contenido: 'bg-dark-subtle text-body-emphasis',
      titulo: 'bg-success-subtle text-success-emphasis',
      bajada: 'bg-success-subtle text-success-emphasis',
      chip: 'bg-danger-subtle text-danger-emphasis',
    }
    return clases[tipo] ?? 'bg-secondary-subtle text-secondary-emphasis'
  }

  // En qué puesto se dibuja esta capa. El render recorre `capas` de principio
  // a fin, así que el índice 0 se dibuja PRIMERO y queda al fondo; el último
  // se dibuja al final y queda arriba de todo. La lista se muestra al revés
  // (arriba en pantalla = arriba en la pieza), y ese cruce es justo lo que se
  // hacía difícil de leer: ahora cada fila dice su número.
  ordenDeDibujo(capa: Capa): number {
    const doc = this.documento()
    if (!doc) return 0
    return doc.capas.findIndex((c) => c.id === capa.id) + 1
  }

  totalCapas(): number {
    return this.documento()?.capas.length ?? 0
  }

  cambiarFormato(f: Formato): void {
    this.formato.set(f)
    this.cargar()
  }

  seleccionar(id: string): void {
    this.seleccionadaId.set(id)
  }

  alternarVisible(capa: Capa): void {
    // La capa de contenido no se puede ocultar: el backend lo rechaza como
    // error de validación, así que el editor no ofrece el camino.
    if (capa.tipo === 'contenido') return
    this.actualizarCapa(capa.id, { visible: !capa.visible })
  }

  alternarBloqueada(capa: Capa): void {
    this.actualizarCapa(capa.id, { bloqueada: !capa.bloqueada })
  }

  // --- Deshacer / rehacer -------------------------------------------------
  // La pila guarda `Capa[]`, no el DocumentoCapas entero: canonical_width y
  // canonical_height no cambian editando, y `capas_editadas_en` lo escribe el
  // servidor — meterlos haría que deshacer "desguarde" algo que sí pasó.

  private historial = signal<historialPila.Historial<Capa[]>>(historialPila.crear([]))

  puedeDeshacer = computed(() => historialPila.puedeDeshacer(this.historial()))
  puedeRehacer = computed(() => historialPila.puedeRehacer(this.historial()))

  // Se llama al cargar un formato y al guardar: en los dos casos el punto de
  // partida vuelve a ser lo que está en el servidor.
  reiniciarHistorial(): void {
    this.historial.set(historialPila.crear(this.documento()?.capas ?? []))
  }

  // Recibe el estado SIGUIENTE, no el anterior: el anterior ya es el
  // `presente` de la pila. Registrar el viejo dejaría el historial una
  // entrada atrás del documento, y rehacer devolvería el mismo estado que
  // deshacer.
  private registrar(capas: Capa[]): void {
    this.historial.set(historialPila.empujar(this.historial(), capas))
  }

  deshacerCambio(): void {
    if (!this.puedeDeshacer()) return
    const h = historialPila.deshacer(this.historial())
    this.historial.set(h)
    this.aplicarCapas(h.presente)
  }

  rehacerCambio(): void {
    if (!this.puedeRehacer()) return
    const h = historialPila.rehacer(this.historial())
    this.historial.set(h)
    this.aplicarCapas(h.presente)
  }

  // Escribe capas SIN registrar en el historial: deshacer no es un cambio
  // nuevo. Si registrara, cada deshacer empujaría una entrada y nunca se
  // llegaría al principio.
  private aplicarCapas(capas: Capa[]): void {
    const doc = this.documento()
    if (!doc) return
    this.documento.set({ ...doc, capas })
  }

  @HostListener('document:keydown', ['$event'])
  alTeclado(ev: KeyboardEvent): void {
    // Si el foco está en un campo de texto, Ctrl+Z es el del navegador sobre
    // lo tipeado. Robárselo haría que corregir una palabra deshaga un
    // movimiento de capa.
    const destino = ev.target as HTMLElement | null
    if (destino?.tagName === 'INPUT' || destino?.tagName === 'TEXTAREA') return
    if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== 'z') return
    ev.preventDefault()
    if (ev.shiftKey) this.rehacerCambio()
    else this.deshacerCambio()
  }

  // Aplica un cambio parcial a una capa por id, sin mutar el array original
  // (las señales comparan por referencia).
  actualizarCapa(id: string, cambios: Partial<Capa>): void {
    const doc = this.documento()
    if (!doc) return
    const capas = doc.capas.map((c) => (c.id === id ? ({ ...c, ...cambios } as Capa) : c))
    this.registrar(capas)
    this.documento.set({ ...doc, capas })
    // Estos tres cambian el CORTE de línea, no solo cómo se ve: hay que
    // volver a pedir la medición o el lienzo dibuja el corte anterior.
    const c = cambios as Record<string, unknown>
    if ('mayusculas' in c || 'fuente' in c || 'tamano' in c || 'lineas' in c || 'w' in c) {
      this.pedirMedicion()
    }
    if ('fuente' in c) this.registrarFuentesDelDocumento()
  }

  // `texto_fijo` cuenta como gráfica: el tipo lo agrupa ahí
  // (`CapaGrafica = imagen | forma | texto_fijo`) y acepta `efectos`. Las tres
  // zonas de texto dinámico NO — el backend las rechaza con 400, y el
  // equivalente para ellas es `halo`.
  esGrafica(capa: Capa): boolean {
    return capa.tipo === 'imagen' || capa.tipo === 'forma' || capa.tipo === 'texto_fijo'
  }

  // --- Snapping -----------------------------------------------------------
  // Solo al ARRASTRAR, no al redimensionar. `ajustar()` por contrato nunca
  // cambia el tamaño (tiene un test que lo fija), así que aplicarlo al soltar
  // una redimensión movería la caja en vez de ajustar el borde arrastrado —
  // deshaciendo en silencio lo que el usuario acaba de hacer. Snapping en
  // redimensión necesita otra función, y es una fase posterior.

  guiasX = signal<number[]>([])
  guiasY = signal<number[]>([])
  private snappingDesactivado = false

  private limpiarGuias(): void {
    this.guiasX.set([])
    this.guiasY.set([])
  }

  // Las cajas de las demás capas visibles, para pegarse a ellas.
  private vecinasDe(id: string): Caja[] {
    return (this.documento()?.capas ?? [])
      .filter((c) => c.id !== id && c.visible)
      .map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h }))
  }

  // La tolerancia se declara en PÍXELES DE PANTALLA y se convierte a canónicas
  // UNA vez acá. Medida en canónicas, alejarse con el zoom volvería el
  // snapping cada vez más agresivo.
  private aplicarSnapping(id: string, caja: Caja): Caja {
    if (this.snappingDesactivado) {
      this.limpiarGuias()
      return caja
    }
    const doc = this.documento()
    if (!doc) return caja
    const lienzo: Caja = { x: 0, y: 0, w: doc.canonical_width, h: doc.canonical_height }
    const r = ajustar(caja, this.vecinasDe(id), lienzo, aCanonico(TOLERANCIA_PX, this.escala()))
    this.guiasX.set(r.guiasX)
    this.guiasY.set(r.guiasY)
    return r.caja
  }

  // Dónde dibujar una guía, en píxeles de pantalla.
  guiaPx(canonica: number): number {
    return aPantalla(canonica, this.escala())
  }

  // --- Redimensión por tirador --------------------------------------------
  // Mismo criterio que el arrastre: el gesto se lleva ENTERO en píxeles de
  // pantalla y se convierte a canónicas UNA sola vez, al soltar. La cuenta
  // vive en `geometria.ts`, no acá.

  tiradores = TIRADORES

  private gestoRedimension: {
    id: string
    inicial: Caja
    tirador: Tirador
    punteroX: number
    punteroY: number
  } | null = null

  redimensionandoId = signal<string | null>(null)
  redimDx = signal(0)
  redimDy = signal(0)
  proporcion = signal(false)

  empezarRedimension(capa: Capa, tirador: Tirador, ev: MouseEvent): void {
    if (capa.bloqueada) return
    ev.preventDefault()
    // Sin esto, el mousedown del tirador arranca TAMBIÉN el arrastre de la
    // capa y los dos gestos compiten por el mismo movimiento.
    ev.stopPropagation()
    this.seleccionar(capa.id)
    this.gestoRedimension = {
      id: capa.id,
      inicial: { x: capa.x, y: capa.y, w: capa.w, h: capa.h },
      tirador,
      punteroX: ev.clientX,
      punteroY: ev.clientY,
    }
    this.redimensionandoId.set(capa.id)
    this.redimDx.set(0)
    this.redimDy.set(0)
  }

  moverRedimension(ev: MouseEvent): void {
    if (!this.gestoRedimension) return
    this.proporcion.set(ev.shiftKey)
    this.redimDx.set(ev.clientX - this.gestoRedimension.punteroX)
    this.redimDy.set(ev.clientY - this.gestoRedimension.punteroY)
  }

  terminarRedimension(): void {
    const g = this.gestoRedimension
    if (!g) return
    const caja = redimensionar(
      g.inicial,
      g.tirador,
      this.redimDx(),
      this.redimDy(),
      this.escala(),
      this.proporcion(),
    )
    this.actualizarCapa(g.id, caja as Partial<Capa>)
    this.gestoRedimension = null
    this.redimensionandoId.set(null)
    this.redimDx.set(0)
    this.redimDy.set(0)
  }

  // La caja a DIBUJAR, en píxeles de pantalla. Durante un gesto de
  // redimensión muestra el resultado provisorio sin tocar el documento: sin
  // esto la capa no se movería hasta soltar.
  cajaDibujada(capa: Capa): Caja {
    const e = this.escala()
    const c =
      this.redimensionandoId() === capa.id && this.gestoRedimension
        ? redimensionar(
            this.gestoRedimension.inicial,
            this.gestoRedimension.tirador,
            this.redimDx(),
            this.redimDy(),
            e,
            this.proporcion(),
          )
        : { x: capa.x, y: capa.y, w: capa.w, h: capa.h }
    return {
      x: aPantalla(c.x, e),
      y: aPantalla(c.y, e),
      w: aPantalla(c.w, e),
      h: aPantalla(c.h, e),
    }
  }

  // --- Zoom ---------------------------------------------------------------
  // Mueve solo el ancho en pantalla; las coordenadas del documento no se
  // tocan. Acercarse para trabajar cómodo no puede desplazar el diseño.

  zoom(factor: number): void {
    const siguiente = Math.round(this.anchoLienzo() * factor)
    this.anchoLienzo.set(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, siguiente)))
  }

  ajustarAVentana(): void {
    this.anchoLienzo.set(ANCHO_LIENZO_BASE)
  }

  // 100% = un píxel de pantalla por canónica. En un vertical de 1080 el lienzo
  // no entra en la columna y aparece scroll: es lo esperado, es el tamaño real.
  zoomCien(): void {
    const doc = this.documento()
    if (doc) this.anchoLienzo.set(Math.min(ZOOM_MAX, doc.canonical_width))
  }

  // --- Dibujo real del lienzo ---------------------------------------------
  // El lienzo pinta colores, rellenos, degradados, rotación y sombra de
  // verdad, para que el admin vea lo que va a salir. Por eso mismo lleva un
  // aviso permanente de que la tipografía y el corte siguen siendo
  // aproximados: un lienzo creíble que no dice dónde miente es peor que uno
  // obviamente esquemático.

  cssRelleno = cssRelleno

  // La sombra del modelo (dx/dy/desenfoque/color/alfa) se aproxima con
  // `drop-shadow`. El alfa se aplica al color con `color-mix`, porque
  // `drop-shadow` no toma un canal alfa aparte.
  cssSombra(capa: Capa): string | null {
    const sombra = (
      capa as {
        efectos?: {
          sombra?: { dx: number; dy: number; desenfoque: number; color: string; alfa: number }
        }
      }
    ).efectos?.sombra
    if (!sombra) return null
    const color = `color-mix(in srgb, ${sombra.color} ${Math.round(sombra.alfa * 100)}%, transparent)`
    const px = (v: number) => aPantalla(v, this.escala())
    return `drop-shadow(${px(sombra.dx)}px ${px(sombra.dy)}px ${px(sombra.desenfoque)}px ${color})`
  }

  cssRotacion(capa: Capa): string | null {
    return capa.rotacion ? `rotate(${capa.rotacion}deg)` : null
  }

  // El radio de una `forma` se guarda en canónicas como todo lo demás, así
  // que hay que convertirlo para dibujarlo.
  radioPx(capa: Capa): number {
    return aPantalla((capa as { radio?: number }).radio ?? 0, this.escala())
  }

  // --- Arrastre ----------------------------------------------------------
  // El gesto se lleva ENTERO en píxeles de pantalla y se convierte a
  // canónicas UNA sola vez, al soltar. Convertir en cada mousemove
  // redondearía decenas de veces por gesto y cada redondeo arrastraría su
  // error al siguiente: mover una capa de un lado a otro y volver no la
  // dejaría donde estaba.
  private gesto: {
    id: string
    xInicial: number
    yInicial: number
    punteroX: number
    punteroY: number
  } | null = null

  // Desplazamiento del gesto en curso, en píxeles de pantalla. La plantilla
  // lo suma a la posición dibujada para que la capa siga al mouse sin tocar
  // todavía el documento.
  arrastreDx = signal(0)
  arrastreDy = signal(0)

  arrastrandoId = signal<string | null>(null)

  empezarArrastre(capa: Capa, ev: MouseEvent): void {
    if (capa.bloqueada) return
    ev.preventDefault()
    this.seleccionar(capa.id)
    this.gesto = {
      id: capa.id,
      xInicial: capa.x,
      yInicial: capa.y,
      punteroX: ev.clientX,
      punteroY: ev.clientY,
    }
    this.arrastrandoId.set(capa.id)
    this.arrastreDx.set(0)
    this.arrastreDy.set(0)
  }

  // Van en el contenedor del lienzo, no en cada capa: si el puntero se
  // adelanta al elemento (un gesto rápido lo deja atrás), el movimiento se
  // sigue siguiendo igual.
  moverArrastre(ev: MouseEvent): void {
    if (!this.gesto) return
    // Alt desactiva el pegado durante el gesto, para poder poner una capa
    // justo al lado de un borde sin que salte encima.
    this.snappingDesactivado = ev.altKey
    this.arrastreDx.set(ev.clientX - this.gesto.punteroX)
    this.arrastreDy.set(ev.clientY - this.gesto.punteroY)
  }

  terminarArrastre(): void {
    const g = this.gesto
    if (!g) return
    const e = this.escala()
    // La suma se hace en ESPACIO CANÓNICO: se convierte el desplazamiento
    // una vez y se suma al valor canónico original. Convertir la posición
    // final de pantalla (que ya es una suma de píxeles redondeados) metería
    // el error de no-asociatividad que documenta escala.ts.
    const actual = this.documento()?.capas.find((c) => c.id === g.id)
    const caja = this.aplicarSnapping(g.id, {
      x: g.xInicial + aCanonico(this.arrastreDx(), e),
      y: g.yInicial + aCanonico(this.arrastreDy(), e),
      w: actual?.w ?? 0,
      h: actual?.h ?? 0,
    })
    this.actualizarCapa(g.id, { x: caja.x, y: caja.y } as Partial<Capa>)
    this.limpiarGuias()
    this.gesto = null
    this.arrastrandoId.set(null)
    this.arrastreDx.set(0)
    this.arrastreDy.set(0)
  }

  // Desplazamiento a aplicar al dibujar: solo la capa que se está
  // arrastrando se corre, el resto queda quieta.
  desplazamientoX(capa: Capa): number {
    return this.arrastrandoId() === capa.id ? this.arrastreDx() : 0
  }

  desplazamientoY(capa: Capa): number {
    return this.arrastrandoId() === capa.id ? this.arrastreDy() : 0
  }

  // El binario de una pieza sale de un endpoint AUTENTICADO, y una <img src>
  // no puede mandar el header de Authorization. Por eso no hay una URL que
  // pegar en la plantilla: se descarga el blob una vez por pieza y se guarda
  // su object URL acá. La plantilla lee de este mapa.
  private urlsPorPieza = signal<Record<string, string>>({})

  urlPieza(capa: Capa): string {
    const pieza = this.piezaDe(capa)
    if (pieza) return this.urlsPorPieza()[pieza.id] ?? ''
    if (capa.tipo !== 'imagen') return ''
    return this.urlsPorCapa()[capa.id] ?? ''
  }

  private urlsPorCapa = signal<Record<string, string>>({})
  private capasSinArchivo = signal<Record<string, true>>({})
  private piezasCargadas = signal(false)

  // Las capas `imagen` de una página armada con `.zip` apuntan a los artboards
  // (`assets/<Página>/FONDO VERTICAL.svg`), que no son piezas de la biblioteca
  // y no tienen id de pieza: `/piezas/:piezaId/archivo` no las puede servir.
  // Para ésas está `/capas/:capaId/archivo`, que sirve el `archivo` de
  // cualquier capa.
  //
  // Por qué esa ruta NO se usa para todas: el backend la resuelve leyendo el
  // documento GUARDADO. Si el admin repunta una capa a otra pieza y todavía no
  // guardó, devolvería el archivo viejo — la misma clase de mentira que tenía
  // el preview. La biblioteca, en cambio, se matchea contra el `archivo` que
  // la capa tiene AHORA en pantalla, así que tiene prioridad.
  private precargarArchivosDeCapas(): void {
    // Antes de que llegue la biblioteca no se puede saber si una capa se
    // resuelve por pieza: pedir igual gastaría un request por capa que después
    // no se usa.
    if (!this.piezasCargadas()) return
    const doc = this.documento()
    if (!doc) return
    for (const capa of doc.capas) {
      if (capa.tipo !== 'imagen') continue
      if (this.piezaDe(capa)) continue
      if (this.urlsPorCapa()[capa.id] || this.capasSinArchivo()[capa.id]) continue
      this.capasService.archivoDeCapa(this.paginaId(), this.formato(), capa.id).subscribe({
        next: (blob) => {
          this.urlsPorCapa.set({ ...this.urlsPorCapa(), [capa.id]: URL.createObjectURL(blob) })
        },
        // 400 (la capa no tiene arte) o 404 (no existe, o su ruta cae fuera
        // del volumen compartido). Se marca para no reintentar en cada ciclo
        // de detección de cambios, y la capa queda con su aviso a la vista.
        error: () => {
          this.capasSinArchivo.set({ ...this.capasSinArchivo(), [capa.id]: true })
        },
      })
    }
  }

  private olvidarArchivosDeCapas(): void {
    for (const url of Object.values(this.urlsPorCapa())) URL.revokeObjectURL(url)
    this.urlsPorCapa.set({})
    this.capasSinArchivo.set({})
  }

  // El `archivo` de una capa `imagen` es la RUTA que el render resuelve, y es
  // exactamente el valor que devuelve `pieza.archivo` (así lo guarda
  // `panel-imagen`). Antes esto matcheaba con `capa.archivo.endsWith(p.id)` y
  // no acertaba NUNCA: en disco las piezas se guardan como `<uuid><extensión>`,
  // así que la ruta termina en `.svg`, no en el id. Ninguna capa imagen se
  // dibujaba, ni siquiera con su pieza bien elegida en el panel.
  private piezaDe(capa: Capa): Pieza | null {
    if (capa.tipo !== 'imagen') return null
    const archivo = capa.archivo
    const porRuta = this.piezas().find((p) => p.archivo === archivo)
    if (porRuta) return porRuta
    // Fallback por nombre de archivo: tolera que la raíz de assets del server
    // cambie entre lo guardado y lo listado. El nombre en disco es un uuid,
    // así que no hay riesgo de confundir dos piezas.
    const nombre = this.nombreDeArchivo(archivo)
    return this.piezas().find((p) => this.nombreDeArchivo(p.archivo) === nombre) ?? null
  }

  private nombreDeArchivo(ruta: string): string {
    return ruta.split(/[\\/]/).pop() ?? ruta
  }

  // Una capa `imagen` que apunta a un archivo que NO está en la biblioteca no
  // se puede DIBUJAR acá: el único endpoint que sirve binarios de arte es
  // `/piezas/:piezaId/archivo`. Es el caso de toda página armada con el `.zip`
  // — sus capas `fondo` y `logo` apuntan a los artboards
  // (`franja_svg_path`/`logo_svg_path`), que nunca entraron a la biblioteca.
  // El render SÍ las resuelve (lee la ruta del disco), así que el diseño
  // publicado está bien: lo que falta es del editor.
  //
  // Decirlo es la diferencia entre "el editor está roto" y "falta subir esta
  // pieza a la biblioteca".
  piezaFaltante(capa: Capa): boolean {
    if (capa.tipo !== 'imagen') return false
    if (this.urlPieza(capa)) return false
    // Mientras el archivo está en vuelo no es "faltante": marcarlo ahí haría
    // parpadear el aviso en cada carga.
    return this.capasSinArchivo()[capa.id] === true
  }

  // Descarga cada pieza una sola vez. Sin esta guarda, el getter de la
  // plantilla dispararia una descarga por ciclo de deteccion de cambios.
  private precargarPiezas(piezas: Pieza[]): void {
    for (const pieza of piezas) {
      if (this.urlsPorPieza()[pieza.id]) continue
      this.capasService.urlArchivoPieza(this.paginaId(), pieza.id).subscribe({
        next: (blob) => {
          this.urlsPorPieza.set({
            ...this.urlsPorPieza(),
            [pieza.id]: URL.createObjectURL(blob),
          })
        },
        // Una pieza que no se puede bajar deja su capa como marco punteado,
        // no rompe el editor entero.
        error: () => undefined,
      })
    }
  }

  // Los object URL viven hasta que se los revoca: sin esto, entrar y salir
  // del editor varias veces se acumula en memoria del navegador.
  ngOnDestroy(): void {
    for (const url of Object.values(this.urlsPorPieza())) {
      URL.revokeObjectURL(url)
    }
    for (const url of Object.values(this.urlsPorCapa())) {
      URL.revokeObjectURL(url)
    }
    const prev = this.previewUrl()
    if (prev) URL.revokeObjectURL(prev)
    if (this.temporizadorMedicion) clearTimeout(this.temporizadorMedicion)
  }

  // --- Crear, borrar y reordenar capas -------------------------------------
  // El editor tiene que dejar ARMAR una pila, no solo mover la que vino de la
  // migración. Las capas que trae una página son un punto de partida, igual
  // que las capas por defecto de un archivo de Photoshop: se agregan, se
  // borran y se reordenan.
  //
  // Un solo límite viene del backend (`validar-capas.ts`) y no es opinión de
  // esta pantalla: tiene que haber EXACTAMENTE UNA capa `contenido`. Por eso
  // no se puede borrar ni duplicar. Todo lo demás es libre — incluido un
  // diseño SIN titular, que el backend dejó de rechazar (antes exigía al
  // menos una capa `titulo`; el editor lo bloqueaba por eso).

  // Tipos que el usuario puede agregar. `contenido` no está porque ya hay
  // exactamente una y una segunda haría fallar el guardado.
  tiposAgregables: { tipo: Capa['tipo']; etiqueta: string }[] = [
    { tipo: 'imagen', etiqueta: 'Imagen (pieza)' },
    { tipo: 'forma', etiqueta: 'Forma' },
    { tipo: 'texto_fijo', etiqueta: 'Texto fijo' },
    { tipo: 'titulo', etiqueta: 'Titular' },
    { tipo: 'bajada', etiqueta: 'Bajada' },
    { tipo: 'chip', etiqueta: 'Chip de categoría' },
  ]

  // Un id nuevo, único dentro de la pila y dentro del juego de caracteres
  // que exige el backend ([A-Za-z0-9_-]): un id con acentos o espacios
  // rompe el SVG de la plancha.
  private idNuevo(tipo: string): string {
    const usados = new Set((this.documento()?.capas ?? []).map((c) => c.id))
    let n = 1
    while (usados.has(`${tipo}_${n}`)) n++
    return `${tipo}_${n}`
  }

  // Para una capa de texto nueva hace falta una fuente. No se puede inventar
  // una ruta: se copia la de otra capa de texto de la misma página, que es
  // la que el render sabe resolver. Sin ninguna, no se puede agregar texto y
  // se dice por qué.
  private fuenteDeReferencia(): { fuente: string; color: string } | null {
    const doc = this.documento()
    if (!doc) return null
    const conFuente = doc.capas.find(
      (c) => c.tipo === 'titulo' || c.tipo === 'bajada' || c.tipo === 'chip' || c.tipo === 'texto_fijo',
    ) as { fuente?: string; color?: string } | undefined
    if (!conFuente?.fuente) return null
    return { fuente: conFuente.fuente, color: conFuente.color ?? 'white' }
  }

  agregarCapa(tipo: Capa['tipo']): void {
    const doc = this.documento()
    if (!doc) return
    this.error.set('')

    const id = this.idNuevo(tipo)
    // Se planta centrada y a un cuarto del lienzo: visible de entrada, sin
    // taparlo todo. El usuario la mueve desde ahí.
    const base = {
      id,
      nombre: `Capa ${id}`,
      visible: true,
      bloqueada: false,
      x: Math.round(doc.canonical_width * 0.25),
      y: Math.round(doc.canonical_height * 0.4),
      w: Math.round(doc.canonical_width * 0.5),
      h: Math.round(doc.canonical_height * 0.1),
    }

    let capa: Capa
    if (tipo === 'imagen') {
      const pieza = this.piezas()[0]
      if (!pieza) {
        this.error.set('Para agregar una imagen primero subí una pieza (abajo, en "Piezas de esta página").')
        return
      }
      capa = { ...base, tipo: 'imagen', archivo: pieza.archivo, ajuste: 'contener' } as Capa
    } else if (tipo === 'forma') {
      capa = { ...base, tipo: 'forma', relleno: { modo: 'solido', color: '#000000' } } as Capa
    } else {
      const ref = this.fuenteDeReferencia()
      if (!ref) {
        this.error.set('Esta página no tiene ninguna capa de texto de la que copiar la fuente, así que no se puede agregar texto todavía.')
        return
      }
      const comun = { ...base, fuente: ref.fuente, tamano: 44, color: ref.color, anchor: 'abajo', align: 'izquierda' }
      capa =
        tipo === 'texto_fijo'
          ? ({ ...comun, tipo: 'texto_fijo', texto: 'Texto fijo' } as Capa)
          : ({ ...comun, tipo } as Capa)
    }

    // Se agrega al final del array = ARRIBA de todo en el dibujo, que es lo
    // que espera quien viene de un editor de capas.
    const capas = [...doc.capas, capa]
    this.registrar(capas)
    this.documento.set({ ...doc, capas })
    this.seleccionadaId.set(id)
  }

  // Motivo por el que una capa no se puede borrar, o null si sí se puede.
  // Devuelve el motivo en vez de un booleano para poder explicarlo en la
  // interfaz: un botón deshabilitado sin razón es una pared.
  motivoNoBorrable(capa: Capa): string | null {
    if (capa.tipo === 'contenido') {
      return 'Es el video o la foto del usuario: toda pila necesita exactamente una.'
    }
    return null
  }

  borrarCapa(capa: Capa): void {
    const motivo = this.motivoNoBorrable(capa)
    if (motivo) {
      this.error.set(`No se puede borrar "${capa.nombre}". ${motivo}`)
      return
    }
    const doc = this.documento()
    if (!doc) return
    this.error.set('')
    const capas = doc.capas.filter((c) => c.id !== capa.id)
    this.registrar(capas)
    this.documento.set({ ...doc, capas })
    if (this.seleccionadaId() === capa.id) this.seleccionadaId.set(null)
  }

  duplicarCapa(capa: Capa): void {
    const doc = this.documento()
    if (!doc) return
    if (capa.tipo === 'contenido') {
      this.error.set('No se puede duplicar la capa de contenido: tiene que haber exactamente una.')
      return
    }
    const id = this.idNuevo(capa.tipo)
    const copia = { ...capa, id, nombre: `${capa.nombre} (copia)` } as Capa
    const capas = [...doc.capas, copia]
    this.registrar(capas)
    this.documento.set({ ...doc, capas })
    this.seleccionadaId.set(id)
  }

  // El índice que trae el CDK es de la lista MOSTRADA, que está invertida
  // respecto del array (el índice 0 del array es la capa de más abajo, y en un
  // panel lo de abajo va abajo). Usarlo tal cual deja el orden al revés —
  // mismo tipo de error que el swap de portadas (the project notes §17.2).
  //
  // No se usa `moveItemInArray` del CDK a propósito: muta el array que recibe,
  // y las señales comparan por referencia.
  soltarCapa(evento: CdkDragDrop<Capa[]>): void {
    const doc = this.documento()
    if (!doc) return
    const total = doc.capas.length
    const desde = indiceReal(evento.previousIndex, total)
    const hasta = indiceReal(evento.currentIndex, total)
    if (desde === hasta) return
    const capas = moverEnArray(doc.capas, desde, hasta)
    this.registrar(capas)
    this.documento.set({ ...doc, capas })
  }

  // Reordenar cambia QUÉ TAPA A QUÉ: el array va de abajo hacia arriba, así
  // que "subir" en el dibujo es moverse hacia el final del array.
  moverEnPila(capa: Capa, direccion: -1 | 1): void {
    const doc = this.documento()
    if (!doc) return
    const i = doc.capas.findIndex((c) => c.id === capa.id)
    const j = i + direccion
    if (i < 0 || j < 0 || j >= doc.capas.length) return
    const capas = [...doc.capas]
    ;[capas[i], capas[j]] = [capas[j], capas[i]]
    this.registrar(capas)
    this.documento.set({ ...doc, capas })
  }

  // --- Medición de texto --------------------------------------------------
  // REGLA 2 del backend: el corte de líneas y el tamaño de fuente los decide
  // `/medir`, midiendo contra la fuente real con la que FFmpeg va a dibujar.
  // El navegador NO puede reproducir eso: otra fuente resuelta, otro cálculo
  // de ancho, otro criterio de corte. Calcularlo acá y dibujarlo distinto es
  // lo que en el módulo de portadas imprimió ediciones enteras con todos los
  // titulares cortados a mitad de frase.
  //
  // Por eso el editor NUNCA envuelve texto: pide, espera y dibuja lo que le
  // devuelven.
  medicionesPorCapa = signal<Record<string, ResultadoMedicion>>({})
  midiendo = signal(false)

  // Un texto de prueba POR ZONA, no uno solo para las tres. Compartirlo hacía
  // que el chip se midiera con el titular entero —una etiqueta de categoría
  // nunca es una oración— y que la bajada se viera con un texto demasiado
  // corto para revelar si su caja aguanta un párrafo de verdad.
  textoTitulo = signal('El municipio anuncia obras de agua potable para la zona sur')
  textoBajada = signal(
    'La obra beneficiará a más de veinte mil vecinos de la zona sur y contempla nuevas redes de distribución, dos tanques de almacenamiento y medidores domiciliarios en los barrios que hoy reciben agua por cisterna.',
  )
  textoChip = signal('Economía')

  // El texto con el que se mide cada capa depende de qué zona es.
  textoDeCapa(capa: Capa): string {
    if (capa.tipo === 'chip') return this.textoChip()
    if (capa.tipo === 'bajada') return this.textoBajada()
    return this.textoTitulo()
  }

  private temporizadorMedicion: ReturnType<typeof setTimeout> | null = null

  // Con retardo porque se dispara al tipear: sin él, cada tecla sería una
  // llamada al backend.
  pedirMedicion(): void {
    if (this.temporizadorMedicion) clearTimeout(this.temporizadorMedicion)
    this.temporizadorMedicion = setTimeout(() => this.medirCapasDeTexto(), 400)
  }

  medirCapasDeTexto(): void {
    const doc = this.documento()
    if (!doc) return
    const deTexto = doc.capas.filter(
      (c) => c.tipo === 'titulo' || c.tipo === 'bajada' || c.tipo === 'chip',
    )
    if (deTexto.length === 0) return

    this.midiendo.set(true)
    let pendientes = deTexto.length
    for (const capa of deTexto) {
      this.capasService
        .medir(this.paginaId(), this.formato(), capa.id, this.textoDeCapa(capa))
        .subscribe({
          next: (m) => {
            this.medicionesPorCapa.set({ ...this.medicionesPorCapa(), [capa.id]: m })
            if (--pendientes === 0) this.midiendo.set(false)
          },
          // Una capa que no se pudo medir se sigue dibujando como caja; no
          // se inventa un corte de texto, que es justo lo que esta función
          // existe para no hacer.
          error: () => {
            if (--pendientes === 0) this.midiendo.set(false)
          },
        })
    }
  }

  lineasDe(capa: Capa): string[] {
    return this.medicionesPorCapa()[capa.id]?.lineas ?? []
  }

  // El backend achica la fuente cuando el texto no entra en el alto
  // disponible. Que eso pase es información que el admin necesita ver: le
  // dice que la caja le queda chica al titular de prueba.
  fueAchicada(capa: Capa): boolean {
    const m = this.medicionesPorCapa()[capa.id]
    if (!m) return false
    const configurado = (capa as { tamano?: number }).tamano
    return configurado !== undefined && m.fontSizePx < configurado
  }

  // --- Tipografía real en el lienzo ---------------------------------------
  // El lienzo dibujaba TODO con la fuente de la app, así que cambiar la
  // tipografía de una capa no se veía: el corte de línea cambiaba (eso lo
  // decide `/medir`) pero los glifos eran siempre los mismos. Acá se baja el
  // `.ttf` de cada fuente en uso y se registra con `FontFace`, que es la
  // única forma de que el navegador dibuje un archivo que no está instalado.
  //
  // Solo se registran las fuentes que el documento USA (dos o tres), no las
  // 49 de la biblioteca: sería medio disco por cada vez que se abre el
  // editor.
  // Las capas tal como están GUARDADAS en el servidor. Sirven para detectar
  // que la medición que se está dibujando ya no corresponde a lo que el
  // usuario tiene en pantalla.
  private capasGuardadas = signal<Capa[]>([])

  // `/medir` recibe `{ capaId, texto }` y NADA de la capa: el backend la lee
  // del documento GUARDADO. O sea que cambiar el tamaño, la fuente o el ancho
  // y volver a medir devuelve exactamente lo mismo que antes — el lienzo no
  // se mueve y parece que el editor ignoró el cambio.
  //
  // No se puede arreglar dibujando el tamaño local: la regla dura del
  // contrato es que el corte de línea y el tamaño los decide el backend, y
  // calcularlos acá es lo que en el módulo de portadas imprimió ediciones
  // enteras con los titulares cortados. Lo que sí se puede es DECIRLO.
  medicionDesactualizada(capa: Capa): boolean {
    const guardada = this.capasGuardadas().find((c) => c.id === capa.id)
    if (!guardada) return false
    const campos = ['fuente', 'tamano', 'lineas', 'interlineado', 'w', 'h', 'mayusculas']
    const actual = capa as unknown as Record<string, unknown>
    const previa = guardada as unknown as Record<string, unknown>
    return campos.some((campo) => actual[campo] !== previa[campo])
  }

  hayMedicionDesactualizada(): boolean {
    const doc = this.documento()
    if (!doc) return false
    return doc.capas
      .filter((c) => c.tipo === 'titulo' || c.tipo === 'bajada' || c.tipo === 'chip')
      .some((c) => this.medicionDesactualizada(c))
  }

  private familiasCss = signal<Record<string, string>>({})
  private fuentesEnVuelo = new Set<string>()

  private nombreCssDeFuente(ruta: string): string {
    return this.familiasCss()[ruta] ?? ''
  }

  private registrarFuente(ruta: string): void {
    if (!ruta) return
    if (this.familiasCss()[ruta] || this.fuentesEnVuelo.has(ruta)) return
    this.fuentesEnVuelo.add(ruta)
    this.capasService.archivoFuente(this.paginaId(), ruta).subscribe({
      next: (blob) => {
        const nombre = `capa-fuente-${ruta.replace(/[^a-zA-Z0-9]/g, '_')}`
        blob
          .arrayBuffer()
          .then((datos) => new FontFace(nombre, datos).load())
          .then((cargada) => {
            document.fonts.add(cargada)
            this.familiasCss.set({ ...this.familiasCss(), [ruta]: nombre })
          })
          // Una fuente que el navegador no puede parsear deja la capa con la
          // tipografía por defecto; no rompe el editor.
          .catch(() => undefined)
      },
      error: () => undefined,
    })
  }

  private registrarFuentesDelDocumento(): void {
    const doc = this.documento()
    if (!doc) return
    for (const capa of doc.capas) {
      const ruta = (capa as unknown as { fuente?: string }).fuente
      if (ruta) this.registrarFuente(ruta)
    }
  }

  // --- Cómo se ve una zona de texto --------------------------------------
  // El lienzo dibujaba las tres zonas como texto blanco pelado: ignoraba el
  // color de la capa, la placa detrás de cada línea, el halo, el anclaje y la
  // alineación — todos campos que la capa YA trae. Abrir una página no
  // mostraba su diseño, mostraba texto suelto sobre gris.
  //
  // Sigue valiendo la regla 2: el corte y el tamaño de fuente los decide
  // `/medir`. Acá solo se decide de qué color y sobre qué fondo va cada línea
  // que el backend ya cortó.

  anclaAbajo(capa: Capa): boolean {
    return estiloTexto.anclaAbajo(capa as estiloTexto.ZonaTextoCss)
  }

  alineaCentro(capa: Capa): boolean {
    return estiloTexto.alineaCentro(capa as estiloTexto.ZonaTextoCss)
  }

  // Contra qué borde de la CAJA se apoya el bloque, según cómo ancla el
  // render (ver `anclajeHorizontal`): 'centro' NO se apoya en el centro de la
  // caja, se centra sobre `x`, o sea sobre el borde izquierdo. Por eso el
  // caso centro se dibuja apoyado a la izquierda y después se corre media
  // línea con un translate.
  justificadoDe(capa: Capa): string {
    return estiloTexto.anclajeHorizontal(capa as estiloTexto.ZonaTextoCss) === 'derecha'
      ? 'flex-end'
      : 'flex-start'
  }

  desplazamientoCentro(capa: Capa): string {
    return estiloTexto.anclajeHorizontal(capa as estiloTexto.ZonaTextoCss) === 'centro-sobre-x'
      ? 'translateX(-50%)'
      : 'none'
  }

  // El texto que se DIBUJA, con las mayúsculas ya aplicadas. El backend las
  // aplica antes de medir, así que `/medir` devuelve las líneas ya
  // transformadas; esto cubre el rato entre que se toca el interruptor y
  // llega la medición nueva.
  lineaDibujada(capa: Capa, linea: string): string {
    return estiloTexto.aplicarMayusculas(linea, capa as estiloTexto.ZonaTextoCss)
  }

  // Un solo objeto de estilo por línea: la placa del render es POR LÍNEA
  // (cada una se rasteriza del ancho de su propio texto más el pad, ver
  // `zona-texto-builder.ts`), así que acá cada línea es un inline-block con
  // su propio fondo, no un bloque con un fondo común.
  estiloLinea(capa: Capa): Record<string, string> {
    const zona = capa as estiloTexto.ZonaTextoCss
    const escala = this.escala()
    const estilo: Record<string, string> = {
      color: zona.color ?? '#FFFFFF',
      'font-size': `${this.tamanoMedidoPx(capa)}px`,
      // Con la fuente real registrada, el lienzo dibuja los glifos que se van
      // a publicar. Mientras no esté, cae a la del sistema.
      'font-family': this.nombreCssDeFuente(zona.fuente ?? '')
        ? `"${this.nombreCssDeFuente(zona.fuente ?? '')}", sans-serif`
        : 'sans-serif',
      // Halo y sombra son dos `text-shadow` distintos del render (borderw vs
      // shadowx/shadowy) y en CSS conviven en la misma propiedad.
      'text-shadow': [estiloTexto.cssHalo(zona), estiloTexto.cssSombraTexto(zona)]
        .filter((v) => v !== 'none')
        .join(', ') || 'none',
      'white-space': 'nowrap',
      transform: this.desplazamientoCentro(capa),
    }
    if (zona.opacidad !== undefined && zona.opacidad !== 1) {
      estilo['opacity'] = String(zona.opacidad)
    }
    if (zona.interlineado !== undefined) {
      estilo['line-height'] = `${aPantalla(zona.interlineado, escala)}px`
    }

    // Chip y zona de texto traen su fondo en campos distintos, a propósito
    // del lado del backend. Mezclarlos acá volvería a juntar lo que allá está
    // separado.
    if (capa.tipo === 'chip' && estiloTexto.hayPildoraChip(zona)) {
      estilo['background'] = zona.relleno_color!
      estilo['border-radius'] = `${aPantalla(zona.radio ?? 0, escala)}px`
      estilo['padding'] = `0 ${aPantalla(zona.pad_x ?? 0, escala)}px`
      return estilo
    }

    if (estiloTexto.hayPlaca(zona)) {
      const altoPx = aPantalla(zona.placa_alto!, escala)
      estilo['background'] = estiloTexto.cssColorPlaca(zona.placa_color!, zona.placa_alfa!)
      estilo['border-radius'] = `${estiloTexto.radioPlaca(zona, altoPx)}px`
      estilo['padding'] = `0 ${aPantalla(zona.placa_pad!, escala)}px`
      estilo['min-height'] = `${altoPx}px`
      estilo['display'] = 'inline-flex'
      estilo['align-items'] = 'center'
    }
    return estilo
  }

  // El tamaño que el render va a usar de verdad, en canónicas — es el número
  // que le sirve al admin, no los píxeles de pantalla del lienzo.
  tamanoAchicadoCanonico(capa: Capa): number {
    return Math.round(this.medicionesPorCapa()[capa.id]?.fontSizePx ?? 0)
  }

  tamanoPedido(capa: Capa): number {
    return (capa as unknown as { tamano?: number }).tamano ?? 0
  }

  tamanoMedidoPx(capa: Capa): number {
    const m = this.medicionesPorCapa()[capa.id]
    if (!m) return 0
    return aPantalla(m.fontSizePx, this.escala())
  }

  // --- Previsualizar ------------------------------------------------------
  previewUrl = signal<string | null>(null)
  previsualizando = signal(false)

  // El body de `/preview` solo acepta `{ titular, bajada, categoria }` (§5 del
  // brief) y el backend responde 400 ante cualquier clave desconocida: la
  // pila NO viaja en ese request, así que el render sale SIEMPRE de lo último
  // GUARDADO.
  //
  // Durante unas horas este botón GUARDÓ antes de renderizar, para que el
  // preview reflejara los cambios sin guardar. Fue un error y se revirtió:
  // convirtió en destructivo el único botón que servía para mirar sin
  // comprometerse. En producción bastó un arrastre accidental de la capa
  // `logo` y un click acá para dejar el logo de Alteño Alerta en `y: -502`
  // —fuera del lienzo— y sellado en la base, con el `.zip` ya sin permiso
  // para rearmar ese formato. El daño real de "previsualizar" tiene que ser
  // cero.
  //
  // El precio es que el preview puede mostrar algo viejo. Eso se dice en
  // pantalla, al lado del botón, en vez de resolverse escribiendo por
  // sorpresa.
  previsualizar(): void {
    if (!this.documento()) return
    this.previsualizando.set(true)
    this.error.set('')
    this.pedirRender()
  }

  // El render propiamente dicho. Separado de `previsualizar()` para que el
  // guardado previo tenga un solo camino de salida.
  private pedirRender(): void {
    this.capasService
      .preview(this.paginaId(), this.formato(), {
        titular: this.textoTitulo(),
        bajada: this.textoBajada(),
        categoria: this.textoChip(),
      })
      .subscribe({
        next: (blob) => {
          const anterior = this.previewUrl()
          if (anterior) URL.revokeObjectURL(anterior)
          this.previewUrl.set(URL.createObjectURL(blob))
          this.previsualizando.set(false)
        },
        error: (e: HttpErrorResponse) => {
          this.error.set(this.mensajeDe(e))
          this.previsualizando.set(false)
        },
      })
  }

  // --- Piezas -------------------------------------------------------------
  subiendoPieza = signal(false)

  subirPieza(ev: Event): void {
    const input = ev.target as HTMLInputElement
    const archivo = input.files?.[0]
    if (!archivo) return
    this.subiendoPieza.set(true)
    this.error.set('')
    this.capasService.subirPieza(this.paginaId(), archivo).subscribe({
      next: () => {
        this.subiendoPieza.set(false)
        input.value = ''
        this.cargarPiezas()
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(this.mensajeDe(e))
        this.subiendoPieza.set(false)
        input.value = ''
      },
    })
  }

  borrarPieza(pieza: Pieza): void {
    this.error.set('')
    this.capasService.borrarPieza(this.paginaId(), pieza.id).subscribe({
      next: () => this.cargarPiezas(),
      // El 409 trae el detalle de qué formato la sigue usando: se muestra
      // tal cual porque eso es lo accionable.
      error: (e: HttpErrorResponse) => this.error.set(this.mensajeDe(e)),
    })
  }

  // --- Copiar desde otro formato ------------------------------------------
  copiando = signal(false)

  copiarDesde(origen: Formato): void {
    if (origen === this.formato()) return
    this.copiando.set(true)
    this.error.set('')
    this.capasService.copiarDesde(this.paginaId(), this.formato(), origen).subscribe({
      next: (doc) => {
        this.documento.set(doc)
        this.aviso.set(
          `Capas copiadas desde ${origen} y reescaladas a este lienzo. Revisá y guardá.`,
        )
        this.copiando.set(false)
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(this.mensajeDe(e))
        this.copiando.set(false)
      },
    })
  }

  guardar(): void {
    const doc = this.documento()
    if (!doc) return
    this.guardando.set(true)
    this.error.set('')
    this.aviso.set('')
    this.capasService.guardar(this.paginaId(), this.formato(), doc.capas).subscribe({
      next: (res) => {
        this.documento.set({ ...doc, capas_editadas_en: res.capas_editadas_en })
        this.capasGuardadas.set(res.capas)
        this.reiniciarHistorial()
        this.aviso.set('Guardado. Desde ahora el .zip ya no rearma este formato.')
        this.guardando.set(false)
      },
      error: (e: HttpErrorResponse) => {
        // El 400 del backend dice exactamente qué regla se rompió (falta la
        // capa de contenido, hay ids repetidos, una capa de texto trae
        // efectos...). Se muestra tal cual: reescribirlo perdería el detalle
        // que hace accionable el error.
        this.error.set(this.mensajeDe(e))
        this.guardando.set(false)
      },
    })
  }

  private mensajeDe(e: HttpErrorResponse): string {
    const m = e.error?.message
    if (Array.isArray(m)) return m.join(' · ')
    return m || e.message || 'Error inesperado'
  }
}
