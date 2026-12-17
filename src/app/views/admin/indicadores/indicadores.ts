import { DatePipe } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Icon } from '@app/components/icon/icon'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { PaginasService } from '@core/services/paginas.service'
import { PortadasAdminService } from '@core/services/portadas-admin.service'
import { IndicadoresPortada } from '@/app/types'
import { indicadoresVencidos } from '../../portadas/portada-tablero/portada-tablero-format'

type FilaClima = { region: string; texto: string }

// Dólar, UFV y clima por región. No hay fuente automática: alguien los carga
// a mano, así que la pantalla muestra cuándo se actualizaron y avisa si están
// viejos.
@Component({
  selector: 'app-indicadores',
  imports: [DatePipe, FormsModule, Icon, PageBreadcrumb],
  templateUrl: './indicadores.html',
  styles: ``,
})
export class Indicadores implements OnInit {
  dolar = signal('')
  ufv = signal('')
  climas = signal<FilaClima[]>([])
  regionesSugeridas = signal<string[]>([])
  actualizadoEn = signal<string | undefined>(undefined)

  loading = signal(true)
  guardando = signal(false)
  corriendoJob = signal(false)
  error = signal('')
  aviso = signal('')

  vencidos = computed(() => indicadoresVencidos(this.actualizadoEn()))

  constructor(
    private portadasAdmin: PortadasAdminService,
    private paginas: PaginasService
  ) {}

  ngOnInit(): void {
    this.portadasAdmin.indicadores().subscribe({
      next: (indicadores) => {
        this.aplicar(indicadores)
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(
          err.status === 403 ? 'Solo un administrador puede cargar indicadores.' : 'No se pudieron cargar los indicadores.'
        )
        this.loading.set(false)
      },
    })

    // Las regiones se siembran desde las páginas para no tipearlas a mano.
    // Si falla, el campo sigue siendo texto libre: no es bloqueante.
    this.paginas.getPaginasIncluirIncompletas().subscribe({
      next: (paginas) => {
        const regiones = [...new Set(paginas.map((p) => p.region).filter((r): r is string => !!r))].sort()
        this.regionesSugeridas.set(regiones)
      },
      error: () => this.regionesSugeridas.set([]),
    })
  }

  private aplicar(indicadores: IndicadoresPortada): void {
    this.dolar.set(indicadores.dolar_oficial ?? '')
    this.ufv.set(indicadores.ufv ?? '')
    this.climas.set(Object.entries(indicadores.clima_por_region ?? {}).map(([region, texto]) => ({ region, texto })))
    this.actualizadoEn.set(indicadores.updatedAt)
  }

  agregarClima(): void {
    this.climas.update((filas) => [...filas, { region: '', texto: '' }])
  }

  quitarClima(indice: number): void {
    this.climas.update((filas) => filas.filter((_, i) => i !== indice))
  }

  actualizarClima(indice: number, cambios: Partial<FilaClima>): void {
    this.climas.update((filas) => filas.map((f, i) => (i === indice ? { ...f, ...cambios } : f)))
  }

  guardar(): void {
    this.guardando.set(true)
    this.error.set('')
    this.aviso.set('')

    const clima: Record<string, string> = {}
    for (const fila of this.climas()) {
      const region = fila.region.trim()
      if (region) clima[region] = fila.texto.trim()
    }

    this.portadasAdmin
      .actualizarIndicadores({
        dolar_oficial: this.dolar().trim(),
        ufv: this.ufv().trim(),
        clima_por_region: clima,
      })
      .subscribe({
        next: (indicadores) => {
          this.aplicar(indicadores)
          this.guardando.set(false)
          this.aviso.set('Indicadores actualizados.')
        },
        error: () => {
          this.guardando.set(false)
          this.error.set('No se pudieron guardar los indicadores.')
        },
      })
  }

  // Corre el job de indicadores AHORA (BCB + Open-Meteo), sin esperar al cron.
  // Sirve para recuperar el día en que el cron falló: se nota porque la
  // "Última actualización" quedó vieja, ya que ante un fallo el job conserva el
  // valor anterior en vez de escribir vacío. Pisa lo cargado a mano sin guardar.
  correrJob(): void {
    this.corriendoJob.set(true)
    this.error.set('')
    this.aviso.set('')
    this.portadasAdmin.correrJobIndicadores().subscribe({
      next: (indicadores) => {
        this.aplicar(indicadores)
        this.corriendoJob.set(false)
        this.aviso.set('Indicadores traídos de las fuentes.')
      },
      error: () => {
        this.corriendoJob.set(false)
        this.error.set('No se pudieron traer los indicadores de las fuentes.')
      },
    })
  }
}
