import { Component, input, output } from '@angular/core'
import { Capa, Relleno } from '@/app/types'

const MIN_PARADAS = 2
// Provisorio hasta que el backend conteste el hueco 8 de
// docs/backend-request-panel-propiedades-y-animacion.md. Cinco es lo que entra
// en el panel sin volverse ilegible, no un límite conocido del render.
const MAX_PARADAS = 5

// Relleno y radio de una capa `forma`.
//
// `relleno` es una unión discriminada: sólido (color + alfa) o degradado
// (ángulo + paradas). Al cambiar de modo hay que emitir un objeto NUEVO del
// otro tipo, nunca un spread del anterior — el backend rechaza con 400
// cualquier clave desconocida, y un `color` colgado dentro de un degradado
// lo es.
//
// OJO: esto no tiene nada que ver con `relleno_color` de la capa `chip`, que
// es un string suelto. Mismo concepto, dos formas distintas, a propósito.
@Component({
  selector: 'app-panel-forma',
  imports: [],
  templateUrl: './panel-forma.html',
})
export class PanelForma {
  capa = input.required<Capa>()
  cambio = output<Partial<Capa>>()

  relleno(): Relleno {
    return (this.capa() as unknown as { relleno: Relleno }).relleno
  }

  esDegradado(): boolean {
    return this.relleno().modo === 'degradado'
  }

  stops(): { offset: number; color: string; alfa?: number }[] {
    const r = this.relleno()
    return r.modo === 'degradado' ? r.stops : []
  }

  puedeAgregarParada(): boolean {
    return this.esDegradado() && this.stops().length < MAX_PARADAS
  }

  puedeQuitarParada(): boolean {
    return this.esDegradado() && this.stops().length > MIN_PARADAS
  }

  cambiarModo(modo: 'solido' | 'degradado'): void {
    const nuevo: Relleno =
      modo === 'solido'
        ? { modo: 'solido', color: '#000000' }
        : {
            modo: 'degradado',
            angulo: 0,
            stops: [
              { offset: 0, color: '#000000' },
              { offset: 1, color: '#FFFFFF' },
            ],
          }
    this.cambio.emit({ relleno: nuevo } as Partial<Capa>)
  }

  emitirColorSolido(color: string): void {
    const r = this.relleno()
    if (r.modo !== 'solido') return
    this.cambio.emit({ relleno: { ...r, color } } as Partial<Capa>)
  }

  emitirAlfaSolido(valor: string): void {
    const r = this.relleno()
    if (r.modo !== 'solido') return
    this.cambio.emit({ relleno: { ...r, alfa: +valor } } as Partial<Capa>)
  }

  emitirAngulo(valor: string): void {
    const r = this.relleno()
    if (r.modo !== 'degradado') return
    this.cambio.emit({ relleno: { ...r, angulo: +valor } } as Partial<Capa>)
  }

  emitirParada(indice: number, campo: 'offset' | 'color', valor: string): void {
    const r = this.relleno()
    if (r.modo !== 'degradado') return
    const stops = r.stops.map((s, i) =>
      i === indice ? { ...s, [campo]: campo === 'offset' ? +valor : valor } : s,
    )
    this.cambio.emit({ relleno: { ...r, stops } } as Partial<Capa>)
  }

  agregarParada(): void {
    const r = this.relleno()
    if (r.modo !== 'degradado' || !this.puedeAgregarParada()) return
    this.cambio.emit({
      relleno: { ...r, stops: [...r.stops, { offset: 1, color: '#FFFFFF' }] },
    } as Partial<Capa>)
  }

  quitarParada(indice: number): void {
    const r = this.relleno()
    if (r.modo !== 'degradado' || !this.puedeQuitarParada()) return
    this.cambio.emit({
      relleno: { ...r, stops: r.stops.filter((_, i) => i !== indice) },
    } as Partial<Capa>)
  }

  radio(): number {
    return (this.capa() as unknown as { radio?: number }).radio ?? 0
  }

  emitirRadio(valor: string): void {
    this.cambio.emit({ radio: +valor } as Partial<Capa>)
  }
}
