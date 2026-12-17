import { Component, OnInit, computed, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { NgbModal } from '@ng-bootstrap/ng-bootstrap'
import { FotoColumnista } from '@app/components/foto-columnista/foto-columnista'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { ColumnistasService } from '@core/services/columnistas.service'
import { Columnista } from '@/app/types'
import { ColumnistaModal } from './columnista-modal'

/**
 * ABM de columnistas (brief sección 2).
 *
 * Un columnista vive una sola vez acá y se replica como término de taxonomía
 * en cada sitio WordPress al publicar. Esa replicación es automática: no hay
 * nada que disparar ni que mostrar desde esta pantalla.
 *
 * El brief no aclara si `GET /columnistas` incluye a los dados de baja (ver
 * docs/backend-request-columnas-opinion-frontend.md). El filtro por `activo`
 * es del lado del cliente: si nunca llegan inactivos, la pantalla queda
 * correcta igual, con la sección de bajas vacía.
 */
@Component({
  selector: 'app-columnistas-listado',
  imports: [RouterLink, Icon, PageBreadcrumb, FotoColumnista],
  templateUrl: './columnistas-listado.html',
  styles: ``,
})
export class ColumnistasListado implements OnInit {
  columnistas = signal<Columnista[]>([])
  cargando = signal(true)
  error = signal('')
  aviso = signal('')

  activos = computed(() => this.columnistas().filter((c) => c.activo))
  inactivos = computed(() => this.columnistas().filter((c) => !c.activo))

  constructor(
    private servicio: ColumnistasService,
    private modalService: NgbModal
  ) {}

  ngOnInit(): void {
    this.servicio.listar().subscribe({
      next: (columnistas) => {
        this.columnistas.set([...columnistas].sort((a, b) => a.nombre.localeCompare(b.nombre)))
        this.cargando.set(false)
      },
      error: () => {
        this.error.set('No se pudieron cargar los columnistas. Vuelve a intentarlo más tarde.')
        this.cargando.set(false)
      },
    })
  }

  abrirModal(columnista: Columnista | null): void {
    this.aviso.set('')
    const ref = this.modalService.open(ColumnistaModal, { size: 'lg', centered: true, scrollable: true })
    ref.componentInstance.columnista = columnista
    ref.result.then(
      (guardado: Columnista) => this.upsert(guardado),
      // dismiss: el usuario canceló, no hay nada que hacer.
      () => undefined
    )
  }

  darDeBaja(columnista: Columnista): void {
    const confirmado = window.confirm(
      `Se da de baja a ${columnista.nombre}. No va a aparecer al crear columnas nuevas, pero sus artículos ya publicados siguen firmados.`
    )
    if (!confirmado) return

    this.aviso.set('')
    this.servicio.darDeBaja(columnista._id).subscribe({
      next: (actualizado) => this.upsert(actualizado),
      error: () => this.aviso.set(`No se pudo dar de baja a ${columnista.nombre}. Vuelve a intentarlo.`),
    })
  }

  // Reactivar no tiene endpoint documentado: se manda `activo: true` por el
  // PATCH. Si el backend descarta el campo, el columnista vuelve igual que
  // estaba y se avisa, en vez de dar por hecho que funcionó.
  reactivar(columnista: Columnista): void {
    this.aviso.set('')
    this.servicio.actualizar(columnista._id, { activo: true }).subscribe({
      next: (actualizado) => {
        this.upsert(actualizado)
        if (!actualizado.activo) {
          this.aviso.set('El backend todavía no permite reactivar columnistas.')
        }
      },
      error: () => this.aviso.set(`No se pudo reactivar a ${columnista.nombre}. Vuelve a intentarlo.`),
    })
  }

  // Reordena siempre, no solo al agregar: renombrar a alguien también le
  // cambia el lugar en la lista.
  private upsert(columnista: Columnista): void {
    this.columnistas.update((lista) => {
      const i = lista.findIndex((c) => c._id === columnista._id)
      const copia = [...lista]
      if (i === -1) copia.push(columnista)
      else copia[i] = columnista
      return copia.sort((a, b) => a.nombre.localeCompare(b.nombre))
    })
  }
}
