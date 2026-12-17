import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, TemplateRef, computed, signal } from '@angular/core'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap'
import { Observable } from 'rxjs'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PortadasService } from '@core/services/portadas.service'
import { SlotPortada, TableroDia } from '@/app/types'
import { BuscadorCandidatos } from './buscador-candidatos/buscador-candidatos'
import { EditorTextos } from './editor-textos/editor-textos'
import { PortadaPreview } from './portada-preview/portada-preview'
import { SlotFila } from './slot-fila/slot-fila'
import { fechaLarga, slotsCubiertos, swapPosiciones } from './portada-tablero-format'

// El tablero del día: la pantalla que importa del módulo.
//
// Todo el estado vive en el signal `tablero`. Las tres acciones de slot
// devuelven el TableroDia completo, así que la respuesta pisa el estado local
// y nunca hace falta un refetch.
@Component({
  selector: 'app-portada-tablero',
  imports: [BuscadorCandidatos, CdkDrag, CdkDropList, RouterLink, Icon, PageBreadcrumb, PortadaPreview, SlotFila, EditorTextos],
  templateUrl: './portada-tablero.html',
  styles: ``,
})
export class PortadaTablero implements OnInit {
  paginaId = ''

  tablero = signal<TableroDia | null>(null)
  loading = signal(true)
  error = signal('')
  // Hay un PATCH de slots en vuelo. Sin esto la pantalla no daba ninguna señal
  // mientras esperaba y el usuario apretaba el botón varias veces (reportado
  // en prod el 2026-08-11), disparando acciones encimadas sobre el mismo
  // tablero.
  guardandoSlot = signal(false)
  aviso = signal('')

  // Cada cambio de slot incrementa esto; el preview lo escucha y se recarga
  // (con debounce). Nunca se dispara en tecleo.
  versionPreview = signal(0)

  posicionElegida = signal(0)
  enviando = signal(false)
  avisoEnvio = signal('')
  private forzarEnvio = false
  private modalRef: NgbModalRef | null = null

  cubiertos = computed(() => slotsCubiertos(this.tablero()?.slots ?? []))

  fechaTexto = computed(() => fechaLarga(this.tablero()?.fecha ?? ''))

  constructor(
    private portadas: PortadasService,
    private route: ActivatedRoute,
    private modal: NgbModal
  ) {}

  ngOnInit(): void {
    this.paginaId = this.route.snapshot.paramMap.get('paginaId') ?? ''
    this.recargarTablero()
  }

  recargarTablero(): void {
    this.loading.set(true)
    this.error.set('')
    this.portadas.tablero(this.paginaId).subscribe({
      next: (tablero) => {
        this.tablero.set(tablero)
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.status === 404 ? 'Este medio no tiene portada configurada.' : 'No se pudo cargar el tablero.')
        this.loading.set(false)
      },
    })
  }

  // Drag optimista: la lista se reordena al soltar, el PATCH sale después y
  // su respuesta pisa el estado. Si falla, vuelve el orden anterior.
  //
  // 'mover' es un SWAP entre dos posiciones, no una inserción con corrimiento
  // — por eso swapPosiciones() y no el moveItemInArray del CDK.
  alSoltar(evento: CdkDragDrop<SlotPortada[]>): void {
    const actual = this.tablero()
    if (!actual || evento.previousIndex === evento.currentIndex) return

    const posicionOrigen = actual.slots[evento.previousIndex].posicion
    const posicionDestino = actual.slots[evento.currentIndex].posicion
    const anterior = actual.slots

    this.tablero.set({ ...actual, slots: swapPosiciones(anterior, posicionOrigen, posicionDestino) })

    this.portadas
      .patchSlot(this.paginaId, { accion: 'mover', posicion_origen: posicionOrigen, posicion_destino: posicionDestino })
      .subscribe({
        next: (tablero) => {
          this.tablero.set(tablero)
          this.versionPreview.update((v) => v + 1)
        },
        error: (err: HttpErrorResponse) => {
          this.tablero.set({ ...actual, slots: anterior })
          this.mostrarErrorDeSlot(err)
        },
      })
  }

  alAccionarSlot(
    evento: { tipo: 'liberar' | 'elegir' | 'bloquear' | 'quitar' | 'textos'; posicion: number },
    contenido: TemplateRef<unknown>,
    editorTextos: TemplateRef<unknown>,
  ): void {
    if (evento.tipo === 'textos') {
      this.posicionElegida.set(evento.posicion)
      // scrollable: un espacio puede tener 6 campos y uno de ellos de 300
      // caracteres — sin esto el botón de guardar queda fuera de la pantalla.
      this.modalRef = this.modal.open(editorTextos, { size: 'lg', centered: true, scrollable: true })
      return
    }
    if (evento.tipo === 'liberar') {
      this.liberar(evento.posicion)
      return
    }
    if (evento.tipo === 'bloquear') {
      this.bloquear(evento.posicion)
      return
    }
    if (evento.tipo === 'quitar') {
      this.quitar(evento.posicion)
      return
    }
    this.posicionElegida.set(evento.posicion)
    this.modalRef = this.modal.open(contenido, { size: 'lg', centered: true, scrollable: true })
  }

  // El texto corregido cambia lo que va a imprimirse, así que el preview que
  // esté en pantalla queda viejo: se marca igual que con cualquier cambio de
  // espacio. No se recarga el tablero — los textos no viven ahí.
  alGuardarTextos(): void {
    this.modalRef?.close()
    this.versionPreview.update((v) => v + 1)
  }

  alElegirNota(notaPrensaId: string): void {
    this.modalRef?.close()
    this.guardandoSlot.set(true)
    this.portadas
      .patchSlot(this.paginaId, { accion: 'fijar', posicion: this.posicionElegida(), nota_prensa_id: notaPrensaId })
      .subscribe({
        next: (tablero) => {
          this.guardandoSlot.set(false)
          this.tablero.set(tablero)
          this.versionPreview.update((v) => v + 1)
        },
        error: (err: HttpErrorResponse) => this.mostrarErrorDeSlot(err),
      })
  }

  // Bloquear = fijar la nota que YA está en ese espacio. Para el backend es
  // la misma acción 'fijar' de siempre (fijar una nota en el lugar donde ya
  // está no la mueve, la deja clavada), así que no hace falta un endpoint
  // nuevo: lo que faltaba era la forma de pedirlo sin pasar por el buscador.
  //
  // Optimista, igual que el arrastre: el candado se pinta al instante y el
  // PATCH viaja atrás. Antes se esperaba la respuesta con los botones
  // deshabilitados y bloquear se sentía lento aunque hubiera funcionado.
  // Además no hace falta candado contra el doble click: apenas cambia el
  // origen, el botón "Bloquear" desaparece de esa fila.
  bloquear(posicion: number): void {
    const notaPrensaId = this.tablero()?.slots.find((s) => s.posicion === posicion)?.candidato?.notaPrensaId
    if (!notaPrensaId) return

    this.aplicarOptimista(
      posicion,
      'fijada_manual',
      this.portadas.patchSlot(this.paginaId, { accion: 'fijar', posicion, nota_prensa_id: notaPrensaId })
    )
  }

  // Liberar deja el espacio en manos del ranking: la nota puede cambiar, y eso
  // lo resuelve la respuesta del backend. Localmente alcanza con soltar el
  // candado para que la fila reaccione en el acto.
  liberar(posicion: number): void {
    this.aplicarOptimista(posicion, 'auto', this.portadas.patchSlot(this.paginaId, { accion: 'liberar', posicion }))
  }

  // Quitar saca de esta edición una nota marcada para portada. NO es
  // optimista, a diferencia de bloquear/liberar: esos solo cambian el candado
  // de la fila, y acá la nota se va y el ranking sube otra en su lugar —
  // pintar eso localmente sería adivinar cuál. Se espera la respuesta con los
  // botones deshabilitados, como al elegir del buscador.
  quitar(posicion: number): void {
    this.guardandoSlot.set(true)
    this.portadas.patchSlot(this.paginaId, { accion: 'quitar', posicion }).subscribe({
      next: (tablero) => {
        this.guardandoSlot.set(false)
        this.tablero.set(tablero)
        this.versionPreview.update((v) => v + 1)
      },
      error: (err: HttpErrorResponse) => this.mostrarErrorDeSlot(err),
    })
  }

  // Pinta el origen nuevo en la fila, manda el PATCH y deja que la respuesta
  // pise el estado. Si falla, vuelve el tablero anterior y se explica por qué.
  private aplicarOptimista(posicion: number, origen: SlotPortada['origen'], pedido: Observable<TableroDia>): void {
    const actual = this.tablero()
    if (!actual) return
    const anterior = actual.slots

    this.tablero.set({
      ...actual,
      slots: anterior.map((s) => (s.posicion === posicion ? { ...s, origen } : s)),
    })

    pedido.subscribe({
      next: (tablero) => {
        this.tablero.set(tablero)
        this.versionPreview.update((v) => v + 1)
      },
      error: (err: HttpErrorResponse) => {
        this.tablero.set({ ...actual, slots: anterior })
        this.mostrarErrorDeSlot(err)
      },
    })
  }

  // 404 = la posición o la nota ya no existen. 409 = la acción no vale para
  // el estado actual. En los dos casos el tablero local quedó desactualizado:
  // se recarga.
  //
  // El mensaje del backend se muestra tal cual cuando viene: los 409 de este
  // endpoint dicen cosas distintas ("la edición de mañana ya salió", "esa
  // posición la ocupa una nota fijada de portada") y el texto genérico las
  // tapaba a todas — con dos causas distintas en pantalla, el editor no tenía
  // forma de saber cuál le tocó (pasó en producción el 2026-08-10).
  private mostrarErrorDeSlot(err: HttpErrorResponse): void {
    this.guardandoSlot.set(false)
    const delBackend = typeof err.error?.message === 'string' ? err.error.message : ''
    if (delBackend) this.aviso.set(delBackend)
    else if (err.status === 404) this.aviso.set('Esa posición o esa nota ya no existen. Se actualizó el tablero.')
    else if (err.status === 409) this.aviso.set('Esa acción no es válida para el estado actual del tablero.')
    else this.aviso.set('No se pudo aplicar el cambio.')
    this.recargarTablero()
  }

  descartarAviso(): void {
    this.aviso.set('')
  }

  // Enviar sin forzar sale directo. Forzar abre confirmación: el grupo de
  // WhatsApp recibe la portada de nuevo, y eso no se hace sin avisar.
  abrirEnvio(contenido: TemplateRef<unknown>, forzar: boolean): void {
    this.forzarEnvio = forzar
    if (!forzar) {
      this.confirmarEnvio()
      return
    }
    this.modalRef = this.modal.open(contenido, { centered: true })
  }

  confirmarEnvio(): void {
    this.modalRef?.close()
    this.enviando.set(true)
    this.avisoEnvio.set('')

    this.portadas.enviar(this.paginaId, this.forzarEnvio).subscribe({
      next: (resultado) => {
        this.enviando.set(false)
        // 'saltada' NO es un error: ya se envió hoy y no se usó forzar.
        if (resultado.estado === 'saltada') {
          this.avisoEnvio.set(
            resultado.motivo ?? 'La edición de hoy ya se había enviado. Usa "Forzar reenvío" si quieres mandarla de nuevo.'
          )
        } else if (resultado.estado === 'error') {
          this.avisoEnvio.set(resultado.motivo ?? 'El envío falló.')
        } else {
          this.avisoEnvio.set(`Se envió la edición Nº ${resultado.numero_edicion}.`)
        }
        this.recargarTablero()
      },
      error: () => {
        this.enviando.set(false)
        this.avisoEnvio.set('No se pudo enviar la portada.')
      },
    })
  }

  descartarAvisoEnvio(): void {
    this.avisoEnvio.set('')
  }
}
