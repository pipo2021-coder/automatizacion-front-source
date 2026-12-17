import { Component, Signal, computed, signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { NavigationEnd, Router, RouterLink } from '@angular/router'
import { filter, map } from 'rxjs'
import { Icon } from '@app/components/icon/icon'
import { TrabajosProgresoService } from '@core/services/trabajos-progreso.service'
import { ProgresoTrabajoInfo } from '@/app/types'

const RUTA_LISTADO = '/trabajos'
const RUTA_PUBLICAR_REGEX = /^\/trabajos\/[^/]+\/publicar$/
const LARGO_MAX_DESCRIPCION = 40

// La lista de Mis Trabajos ya muestra el progreso por fila — el widget solo
// aporta algo en cualquier OTRA pantalla. Compara solo el path (sin query
// params) para no depender de filtros/orden en la URL.
export function esRutaListado(url: string): boolean {
  return url.split('?')[0] === RUTA_LISTADO
}

// Mismo criterio que esRutaListado, pero para /trabajos/:id/publicar — esa
// pantalla ya muestra el estado de cada Destino en vivo, no hace falta
// duplicarlo en el widget mientras el usuario está justo ahí.
export function esRutaPublicar(url: string): boolean {
  return RUTA_PUBLICAR_REGEX.test(url.split('?')[0])
}

@Component({
  selector: 'app-background-jobs-widget',
  imports: [Icon, RouterLink],
  templateUrl: './background-jobs-widget.html',
  styles: `
    .background-jobs-widget {
      position: fixed;
      right: 1rem;
      bottom: 1rem;
      z-index: 1050;
      width: 320px;
      max-width: calc(100vw - 2rem);
    }

    .background-jobs-widget__body {
      max-height: 280px;
      overflow-y: auto;
    }
  `,
})
export class BackgroundJobsWidget {
  colapsado = signal(false)
  colapsadoPublicaciones = signal(false)

  private rutaActual: Signal<string>

  rendersVisibles = computed(() => !esRutaListado(this.rutaActual()) && this.trabajosProgresoService.trabajosCorriendo().size > 0)
  publicacionesVisibles = computed(
    () => !esRutaPublicar(this.rutaActual()) && this.trabajosProgresoService.publicacionesEnCurso().size > 0
  )

  visible = computed(() => this.rendersVisibles() || this.publicacionesVisibles())

  entradas = computed(() =>
    Array.from(this.trabajosProgresoService.trabajosCorriendo().entries()).map(([trabajoId, info]) => ({ trabajoId, ...info }))
  )

  entradasPublicaciones = computed(() =>
    Array.from(this.trabajosProgresoService.publicacionesEnCurso().entries()).map(([trabajoId, info]) => ({ trabajoId, ...info }))
  )

  constructor(
    private router: Router,
    private trabajosProgresoService: TrabajosProgresoService
  ) {
    this.rutaActual = toSignal(
      this.router.events.pipe(
        filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
        map((evento) => evento.urlAfterRedirects)
      ),
      { initialValue: this.router.url }
    )
  }

  toggleColapsado(): void {
    this.colapsado.update((actual) => !actual)
  }

  toggleColapsadoPublicaciones(): void {
    this.colapsadoPublicaciones.update((actual) => !actual)
  }

  iconoTipo(tipo: ProgresoTrabajoInfo['tipo']): string {
    return tipo === 'video' ? 'video' : 'image'
  }

  descripcionTruncada(descripcion: string): string {
    if (!descripcion) return '(sin descripción)'
    if (descripcion.length <= LARGO_MAX_DESCRIPCION) return descripcion
    return descripcion.slice(0, LARGO_MAX_DESCRIPCION).trimEnd() + '…'
  }
}
