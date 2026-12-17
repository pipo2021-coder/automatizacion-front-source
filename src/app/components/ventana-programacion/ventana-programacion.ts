import { Component, computed, effect, input, output, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { FlatpickrDirective } from 'angularx-flatpickr'
import { Spanish } from 'flatpickr/dist/l10n/es'
import { Icon } from '@app/components/icon/icon'
import { Atajo, Ventana, atajos, textoVentana, validarVentana } from '@/app/core/programacion/ventana'
import {
  aIsoLaPaz,
  claveDiaLaPaz,
  horaLaPaz,
  hoyLaPaz,
  redondearArriba5,
  sumarDias,
  sumarMinutosHora,
} from '@/app/core/programacion/zona-horaria'

/**
 * Selector de ventana de programación: fecha + Desde/Hasta, todo en hora de
 * La Paz sin importar la zona del navegador. Las horas se leen de
 * <input type="time"> como texto 'HH:mm' y se convierten con aIsoLaPaz —
 * nunca pasan por un Date local. Emite la ventana válida o null.
 */
@Component({
  selector: 'app-ventana-programacion',
  imports: [FormsModule, FlatpickrDirective, Icon],
  templateUrl: './ventana-programacion.html',
})
export class VentanaProgramacion {
  cantidad = input.required<number>()
  permiteHoraExacta = input(false)
  inicial = input<Ventana | null>(null)
  ahora = input<() => Date>(() => new Date())

  ventana = output<Ventana | null>()

  readonly locale = Spanish

  fecha = signal('')
  desde = signal('')
  hasta = signal('')
  horaExacta = signal(false)

  hoy = computed(() => hoyLaPaz(this.ahora()()))
  fechaMaxima = computed(() => sumarDias(this.hoy(), 60))
  listaAtajos = computed(() => atajos(this.ahora()()))

  soloUnaHora = computed(() => this.cantidad() === 1 || (this.permiteHoraExacta() && this.horaExacta()))
  cruzaMedianoche = computed(() => !this.soloUnaHora() && !!this.hasta() && this.hasta() < this.desde())

  ventanaActual = computed<Ventana | null>(() => {
    const fecha = this.fecha()
    const desde = this.desde()
    if (!fecha || !desde) return null
    const inicio = aIsoLaPaz(fecha, desde)
    if (this.soloUnaHora()) return { inicio, fin: inicio }
    const hasta = this.hasta()
    if (!hasta) return null
    const fechaFin = this.cruzaMedianoche() ? sumarDias(fecha, 1) : fecha
    return { inicio, fin: aIsoLaPaz(fechaFin, hasta) }
  })

  error = computed(() => {
    const v = this.ventanaActual()
    if (!v) return 'Elige fecha y hora.'
    return validarVentana(v, this.cantidad(), this.permiteHoraExacta(), this.ahora()())
  })

  texto = computed(() => {
    const v = this.ventanaActual()
    return v && !this.error() ? textoVentana(v, this.cantidad()) : ''
  })

  private sembrado = false

  constructor() {
    effect(() => {
      const inicial = this.inicial()
      const ahora = this.ahora()()
      if (this.sembrado) return
      this.sembrado = true
      untracked(() => this.sembrar(inicial, ahora))
    })

    effect(() => {
      const v = this.error() ? null : this.ventanaActual()
      untracked(() => this.ventana.emit(v))
    })
  }

  private sembrar(inicial: Ventana | null, ahora: Date): void {
    if (inicial) {
      this.fecha.set(claveDiaLaPaz(inicial.inicio))
      this.desde.set(horaLaPaz(inicial.inicio))
      this.hasta.set(horaLaPaz(inicial.fin))
      this.horaExacta.set(inicial.inicio === inicial.fin)
      return
    }
    // Por defecto: dentro de 30 min redondeado a 5, ventana de 2 h.
    const inicio = new Date(redondearArriba5(ahora.getTime() + 30 * 60_000))
    this.fecha.set(claveDiaLaPaz(inicio))
    this.desde.set(horaLaPaz(inicio))
    this.hasta.set(sumarMinutosHora(horaLaPaz(inicio), 120))
  }

  aplicarAtajo(a: Atajo): void {
    this.horaExacta.set(false)
    this.fecha.set(a.fecha)
    this.desde.set(a.desde)
    this.hasta.set(a.hasta)
  }
}
