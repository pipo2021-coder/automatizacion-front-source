import { HttpErrorResponse } from '@angular/common/http'
import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges, TemplateRef, signal } from '@angular/core'
import { NgbModal } from '@ng-bootstrap/ng-bootstrap'
import { Icon } from '@app/components/icon/icon'
import { PortadasService } from '@core/services/portadas.service'
import { Subject, catchError, of, switchMap, timeout } from 'rxjs'

// La vista previa NO se genera sola: solo cuando el usuario la pide.
//
// Antes se recargaba al abrir el tablero y después de CADA cambio de espacio.
// Cada una arma el HTML, embebe las imágenes y las manda a rasterizar a
// jsreport, así que curar una portada de 11 espacios costaba once renders
// completos y la pantalla vivía esperando. Reordenar es la tarea frecuente;
// mirar la portada terminada es la ocasional, y ahora se paga solo cuando se
// pide (medido en el access log de producción: 6 PATCH de slots dispararon 7
// previews).
//
// Cuando el tablero cambia después de una vista previa, la imagen queda vieja:
// se avisa y se ofrece actualizarla, en vez de recargarla por las dudas.

// Medido contra producción: ~1.7s en desktop, pero más de 20s en un viewport
// chico sobre red móvil. Pasado este umbral se avisa que está tardando, en vez
// de dejar un esqueleto pulsando que no distingue "lento" de "colgado".
const AVISO_DEMORA_MS = 8000

// Techo duro. Si se pasa de acá, el usuario recibe un error con reintentar en
// lugar de esperar para siempre.
const TIMEOUT_MS = 90000

type EstadoPreview = 'inactivo' | 'cargando' | 'listo' | 'sin-notas' | 'render-caido' | 'error'

@Component({
  selector: 'app-portada-preview',
  imports: [Icon],
  templateUrl: './portada-preview.html',
  styles: ``,
})
export class PortadaPreview implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) paginaId!: string
  // Un contador que el padre incrementa después de cada cambio de slot. Ya no
  // dispara un pedido: solo marca la imagen en pantalla como desactualizada.
  @Input() version = 0

  estado = signal<EstadoPreview>('inactivo')
  url = signal<string | null>(null)

  // Hay una imagen en pantalla y se está pidiendo la siguiente. Se mantiene
  // la anterior visible con un velo encima en vez de volver al esqueleto.
  recargando = signal(false)

  // El tablero cambió después de la última vista previa: lo que se ve en la
  // imagen ya no es lo que va a salir.
  desactualizada = signal(false)

  // El pedido está tardando más de lo normal. Es ortogonal al estado: puede
  // pasar tanto en la primera carga como en una recarga.
  demorado = signal(false)

  private pedidos = new Subject<void>()
  private avisoDemoraId: ReturnType<typeof setTimeout> | null = null

  constructor(
    private portadas: PortadasService,
    private modal: NgbModal
  ) {}

  // Mientras hay un pedido en vuelo el botón se deshabilita. Sin eso, dos
  // clicks seguidos dejan al backend rasterizando dos portadas: switchMap
  // cancela del lado del cliente, pero el render ya salió y la segunda queda
  // encolada detrás de la primera.
  get pidiendo(): boolean {
    return this.estado() === 'cargando' || this.recargando()
  }

  ngOnInit(): void {
    // El catchError va DENTRO del switchMap a propósito: si el error se
    // propaga al stream de afuera, el Subject se completa y el preview no
    // vuelve a cargar nunca más en esa sesión.
    this.pedidos
      .pipe(
        switchMap(() => {
          if (this.url()) this.recargando.set(true)
          else this.estado.set('cargando')
          this.armarAvisoDemora()
          return this.portadas
            .preview(this.paginaId)
            .pipe(
              timeout(TIMEOUT_MS),
              catchError((err) => of(err instanceof HttpErrorResponse ? err : new HttpErrorResponse({ status: 0 })))
            )
        })
      )
      .subscribe((resultado) => {
        if (resultado instanceof Blob) this.mostrar(resultado)
        else this.mostrarError(resultado)
      })
  }

  // Un cambio de espacio no recarga nada: solo marca que lo que se ve quedó
  // viejo. Si todavía no se pidió ninguna vista previa no hay nada que marcar.
  ngOnChanges(cambios: SimpleChanges): void {
    const cambioDeVersion = cambios['version']
    if (!cambioDeVersion || cambioDeVersion.firstChange) return
    if (this.url()) this.desactualizada.set(true)
  }

  ngOnDestroy(): void {
    this.pedidos.complete()
    this.limpiarAvisoDemora()
    this.revocar()
  }

  recargar(): void {
    if (this.pidiendo) return
    this.pedidos.next()
  }

  abrirGrande(contenido: TemplateRef<unknown>): void {
    this.modal.open(contenido, { size: 'lg', centered: true })
  }

  private mostrar(blob: Blob): void {
    this.limpiarAvisoDemora()
    // Recién acá se revoca la anterior: se mantuvo visible mientras llegaba
    // la nueva.
    this.revocar()
    this.url.set(URL.createObjectURL(blob))
    this.estado.set('listo')
    this.recargando.set(false)
    this.desactualizada.set(false)
  }

  // El 409 (faltan notas) y el 502 (jsreport caído) se muestran distinto de
  // un error genérico: ninguno de los dos es culpa del usuario, y el 502 se
  // resuelve solo.
  // Ante un error no se conserva la imagen vieja: mostraría una disposición
  // que ya no es la del tablero.
  private mostrarError(err: HttpErrorResponse): void {
    this.limpiarAvisoDemora()
    this.recargando.set(false)
    this.revocar()
    this.url.set(null)
    this.desactualizada.set(false)
    if (err.status === 409) this.estado.set('sin-notas')
    else if (err.status === 502) this.estado.set('render-caido')
    else this.estado.set('error')
  }

  // Solo cambia el copy: el request sigue vivo hasta TIMEOUT_MS.
  private armarAvisoDemora(): void {
    this.limpiarAvisoDemora()
    this.demorado.set(false)
    this.avisoDemoraId = setTimeout(() => this.demorado.set(true), AVISO_DEMORA_MS)
  }

  private limpiarAvisoDemora(): void {
    this.demorado.set(false)
    if (this.avisoDemoraId !== null) {
      clearTimeout(this.avisoDemoraId)
      this.avisoDemoraId = null
    }
  }

  private revocar(): void {
    const anterior = this.url()
    if (anterior) URL.revokeObjectURL(anterior)
  }
}
