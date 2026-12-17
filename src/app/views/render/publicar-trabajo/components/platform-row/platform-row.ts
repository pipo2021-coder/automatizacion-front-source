import { NgClass } from '@angular/common'
import { Component, computed, input, output } from '@angular/core'
import { Icon } from '@app/components/icon/icon'
import { Destino } from '@/app/types'
import { ICONO_PROGRAMADO, detalleProgramado } from '@/app/core/programacion/estado-programado'
import { esEditable, esIncluidoEditable, esProgramable, esPublicable } from '../../publicar-trabajo-format'

const ETIQUETAS_ESTADO: Record<Destino['estado'], string> = {
  borrador: 'Borrador',
  programado: 'Programado',
  pendiente: 'Pendiente',
  publicando: 'Publicando',
  publicado: 'Publicado',
  error: 'Error',
}

@Component({
  selector: 'app-platform-row',
  imports: [NgClass, Icon],
  templateUrl: './platform-row.html',
  styles: `
    .platform-badge {
      flex-shrink: 0;
    }

    .toggle {
      position: relative;
      width: 34px;
      height: 19px;
      border-radius: 999px;
      background: var(--theme-tertiary-bg);
      flex-shrink: 0;
      cursor: pointer;
    }
    .toggle.on { background: var(--theme-success); }
    .toggle.disabled { opacity: 0.5; cursor: not-allowed; }
    .toggle::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 15px;
      height: 15px;
      border-radius: 50%;
      background: #fff;
      transition: transform 0.15s ease;
    }
    .toggle.on::after { transform: translateX(15px); }

    .segmented {
      display: inline-flex;
      border: 1px solid var(--theme-border-color);
      border-radius: 7px;
      overflow: hidden;
    }
    .segmented button {
      border: none;
      background: var(--theme-body-bg);
      color: var(--theme-body-color);
      opacity: 0.65;
      padding: 0.25rem 0.6rem;
      font-size: 0.75rem;
    }
    .segmented button.active {
      background: var(--theme-primary-bg-subtle);
      color: var(--theme-primary);
      opacity: 1;
    }
    .segmented button:disabled { cursor: not-allowed; opacity: 0.35; }

    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 700;
      flex-shrink: 0;
    }
    .status-pill .dot { width: 6px; height: 6px; border-radius: 50%; }
    .status-pill--borrador { background: var(--theme-secondary-bg-subtle); color: var(--theme-secondary-color); }
    .status-pill--borrador .dot { background: var(--theme-secondary); }
    .status-pill--programado { background: var(--theme-info-bg-subtle); color: var(--theme-info-text-emphasis); }
    .status-pill--programado .dot { background: var(--theme-info); }
    .status-pill--pendiente { background: var(--theme-warning-bg-subtle); color: var(--theme-warning-text-emphasis); }
    .status-pill--pendiente .dot { background: var(--theme-warning); }
    .status-pill--publicando { background: var(--theme-primary-bg-subtle); color: var(--theme-primary); }
    .status-pill--publicando .dot { background: var(--theme-primary); animation: platform-row-pulse 1.4s infinite; }
    .status-pill--publicado { background: var(--theme-success-bg-subtle); color: var(--theme-success-text-emphasis); }
    .status-pill--publicado .dot { background: var(--theme-success); }
    .status-pill--error { background: var(--theme-danger-bg-subtle); color: var(--theme-danger-text-emphasis); }
    .status-pill--error .dot { background: var(--theme-danger); }
    @keyframes platform-row-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }

    .error-note {
      background: var(--theme-danger-bg-subtle);
      color: var(--theme-danger-text-emphasis);
      border-radius: 7px;
      padding: 0.5rem 0.625rem;
      margin-bottom: 0.5rem;
    }

    .link-sm { color: var(--theme-primary); text-decoration: none; }
    .link-sm:hover { text-decoration: underline; }
  `,
})
export class PlatformRow {
  destino = input.required<Destino>()
  tipoTrabajo = input.required<'video' | 'imagen'>()
  procesando = input(false)
  ahora = input<Date>(new Date())

  toggleIncluido = output<void>()
  cambiarTipo = output<'post' | 'reel'>()
  publicar = output<void>()
  reintentar = output<void>()
  eliminar = output<void>()
  programar = output<void>()
  publicarAhora = output<void>()
  reprogramar = output<void>()
  cancelarProgramacion = output<void>()

  readonly iconoProgramado = ICONO_PROGRAMADO

  claseEstado = computed(() => `status-pill--${this.destino().estado}`)
  etiquetaEstado = computed(() => ETIQUETAS_ESTADO[this.destino().estado])
  etiquetaPlataforma = computed(() => (this.destino().plataforma === 'facebook' ? 'Facebook' : 'Instagram'))

  // Un 'programado' sigue siendo editable (caption, hashtags, tipo) igual
  // que un borrador — esEditable(). "incluido" no: ver esIncluidoEditable().
  editable = computed(() => esEditable(this.destino().estado))
  incluidoEditable = computed(() => esIncluidoEditable(this.destino().estado))
  motivoIncluidoBloqueado = computed(() =>
    this.destino().estado === 'programado' ? 'Cancela la programación para excluirlo' : null
  )
  // Un destino es programable si además de editable tiene contenido real —
  // esProgramable() cubre tanto "Programar" (borrador) como "Publicar
  // ahora" sobre uno ya programado.
  puedeProgramar = computed(() => esProgramable(this.destino()))
  detalle = computed(() => detalleProgramado(this.destino().programado_para, this.ahora()))

  // Ningún destino se publica sin contenido real (caption + al menos un
  // hashtag) — ver esPublicable(). El botón queda deshabilitado y explica
  // por qué en el title, en vez de dejar publicar un post vacío.
  puedePublicar = computed(() => esPublicable(this.destino()))
  motivoNoPublicable = computed(() => {
    if (this.puedeProgramar()) return null
    const d = this.destino()
    if (!d.caption.trim() && d.hashtags.length === 0) return 'Falta el caption y al menos un hashtag'
    if (!d.caption.trim()) return 'Falta el caption'
    if (d.hashtags.length === 0) return 'Falta al menos un hashtag'
    return null
  })

  onToggleIncluido(): void {
    if (!this.incluidoEditable() || this.procesando()) return
    this.toggleIncluido.emit()
  }

  onCambiarTipo(tipo: 'post' | 'reel'): void {
    if (!this.editable() || this.procesando()) return
    if (tipo === 'reel' && this.tipoTrabajo() === 'imagen') return
    this.cambiarTipo.emit(tipo)
  }
}
