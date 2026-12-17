import { HttpErrorResponse } from '@angular/common/http'
import { Component, HostListener, OnDestroy, OnInit, computed, effect, inject, signal, untracked } from '@angular/core'
import { Router } from '@angular/router'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { ProgramacionesService } from '@core/services/programaciones.service'
import { NO_DISPONIBLE } from '@/app/core/programacion/errores'
import { fechaDeClave, horaLaPaz, hoyLaPaz, sumarDias, tiempoRestante } from '@/app/core/programacion/zona-horaria'
import { ItemProgramado } from '@/app/types'
import {
  GrupoProgramado, agruparDia, diasConProgramadas, etiquetaPlataforma, etiquetaTipo, grillaMes, iconoTipo, lunesDe, rutaPadre, semana,
} from '../programaciones-format'

const NOMBRES_DIA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

/**
 * Todo lo que está esperando salir, por semana (brief §3.5). Una sola carga
 * por mes visible: la grilla del mes cubre entera cualquier semana cuyo
 * lunes caiga en él. Sin socket: botón Actualizar y recarga al volver a la
 * pestaña.
 */
@Component({
  selector: 'app-programaciones-calendario',
  imports: [Icon, PageBreadcrumb],
  templateUrl: './programaciones-calendario.html',
  styles: `
    .grilla { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
    .grilla button { border: 0; background: transparent; padding: 0.3rem 0; border-radius: 6px; font-size: 0.75rem; position: relative; }
    .grilla button.fuera { opacity: 0.4; }
    .grilla button.en-semana { background: var(--theme-primary-bg-subtle); color: var(--theme-primary); }
    .grilla button.hoy { font-weight: 700; text-decoration: underline; }
    .grilla .punto { position: absolute; bottom: 2px; left: 50%; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--theme-info); }
    .dia + .dia { border-top: 1px solid var(--theme-border-color); }
    .grupo { cursor: pointer; }
  `,
})
export class ProgramacionesCalendario implements OnInit, OnDestroy {
  private servicio = inject(ProgramacionesService)
  private router = inject(Router)

  readonly nombresDia = NOMBRES_DIA
  readonly horaLaPaz = horaLaPaz
  readonly fechaDeClave = fechaDeClave
  readonly etiquetaTipo = etiquetaTipo
  readonly iconoTipo = iconoTipo
  readonly etiquetaPlataforma = etiquetaPlataforma

  ahora = signal(new Date())
  lunes = signal(lunesDe(hoyLaPaz()))
  items = signal<ItemProgramado[]>([])
  cargando = signal(false)
  error = signal('')
  expandidos = signal<Set<string>>(new Set())

  hoy = computed(() => hoyLaPaz(this.ahora()))
  grilla = computed(() => grillaMes(this.lunes()))
  tituloMes = computed(() => {
    const [y, m] = this.grilla().mes.split('-').map(Number)
    return `${MESES[m - 1]} ${y}`
  })
  diasSemana = computed(() => new Set(semana(this.lunes())))
  conProgramadas = computed(() => diasConProgramadas(this.items()))
  dias = computed(() => semana(this.lunes()).map((clave) => ({ clave, grupos: agruparDia(this.items(), clave) })))
  totalSemana = computed(() => this.dias().reduce((s, d) => s + d.grupos.reduce((t, g) => t + g.items.length, 0), 0))

  private mesCargado = ''
  private reloj?: ReturnType<typeof setInterval>

  constructor() {
    // Recarga solo cuando la semana cae en otro mes.
    effect(() => {
      const g = this.grilla()
      if (g.mes === this.mesCargado) return
      untracked(() => this.cargar())
    })
  }

  ngOnInit(): void {
    this.reloj = setInterval(() => this.ahora.set(new Date()), 30_000)
  }

  ngOnDestroy(): void {
    clearInterval(this.reloj)
  }

  @HostListener('document:visibilitychange')
  alVolver(): void {
    if (document.visibilityState === 'visible') this.recargar()
  }

  recargar(): void {
    this.cargar()
  }

  private cargar(): void {
    const g = this.grilla()
    const mesSolicitado = g.mes
    this.mesCargado = mesSolicitado
    this.cargando.set(true)
    this.error.set('')
    this.servicio.listar(g.desde, g.hasta).subscribe({
      next: (items) => {
        // Respuesta de un mes que ya no es el actual (llegó tarde, después
        // de que el usuario ya haya navegado a otro): se descarta para no
        // pisar lo que sí corresponde mostrar.
        if (this.mesCargado !== mesSolicitado) return
        this.items.set(items)
        this.cargando.set(false)
      },
      error: (e: HttpErrorResponse) => {
        if (this.mesCargado !== mesSolicitado) return
        this.items.set([])
        this.error.set(e.status === 404 ? NO_DISPONIBLE : 'No se pudieron cargar las programaciones. Intenta de nuevo.')
        this.cargando.set(false)
      },
    })
  }

  semanaAnterior(): void {
    this.lunes.set(sumarDias(this.lunes(), -7))
  }

  semanaSiguiente(): void {
    this.lunes.set(sumarDias(this.lunes(), 7))
  }

  irAHoy(): void {
    this.lunes.set(lunesDe(hoyLaPaz(this.ahora())))
  }

  irADia(clave: string): void {
    this.lunes.set(lunesDe(clave))
  }

  alternar(id: string): void {
    this.expandidos.update((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  abrir(grupo: Pick<GrupoProgramado, 'tipo' | 'padreId'>): void {
    this.router.navigate(rutaPadre(grupo))
  }

  restante(iso: string): string | null {
    return tiempoRestante(iso, this.ahora())
  }

  rangoGrupo(g: GrupoProgramado): string {
    const d = horaLaPaz(g.desde)
    const h = horaLaPaz(g.hasta)
    return d === h ? d : `${d}–${h}`
  }
}
