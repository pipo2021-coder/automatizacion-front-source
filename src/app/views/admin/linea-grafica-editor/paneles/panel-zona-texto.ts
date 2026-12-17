import { Component, input, output } from '@angular/core'
import { Capa, Fuente, PlacaTipo, ZonaAlign, ZonaAnchor } from '@/app/types'
import {
  FamiliaDeFuentes,
  agruparPorFamilia,
  etiquetaDeEstilo,
  familiaDe,
  nombreDeArchivo,
  tieneHomonimas,
} from '../fuentes'

// Los campos comunes a `titulo`, `bajada` y `chip` (brief §2, "Zonas de
// texto").
//
// SOMBRA y OPACIDAD sí van acá desde el 2026-09-02: `drawtext` trae
// `shadowx/shadowy/shadowcolor` y `alpha` de fábrica, y el backend dejó de
// rechazarlas. Lo que sigue prohibido en texto es el DESENFOQUE y la
// ROTACIÓN — `drawtext` no los dibuja y habría que rasterizar el texto
// aparte. La sombra de una zona de texto usa campos propios
// (`sombra_dx`/`sombra_dy`/`sombra_color`/`sombra_alfa`), NO el objeto
// `efectos` de las capas gráficas: `efectos` en una capa de texto sigue
// dando 400.
//
// El corte de línea y el tamaño real NO se calculan acá: los decide `/medir`
// contra la fuente real. `tamano` es lo que se PIDE, no lo que sale.
@Component({
  selector: 'app-panel-zona-texto',
  imports: [],
  templateUrl: './panel-zona-texto.html',
})
export class PanelZonaTexto {
  capa = input.required<Capa>()
  // La biblioteca de fuentes del servidor. Puede venir vacía (el endpoint
  // lista un directorio que puede no existir): en ese caso el select muestra
  // solo la fuente actual, que es mejor que un desplegable en blanco.
  fuentes = input<Fuente[]>([])
  cambio = output<Partial<Capa>>()

  placas: PlacaTipo[] = ['ninguna', 'caja', 'pildora']
  alineaciones: ZonaAlign[] = ['izquierda', 'centro', 'derecha']

  // --- Biblioteca de fuentes: familia → estilo ---------------------------
  familias(): FamiliaDeFuentes[] {
    return agruparPorFamilia(this.fuentes())
  }

  familiaActual(): string {
    return familiaDe(this.fuentes(), this.fuente()) ?? ''
  }

  estilosDeFamiliaActual(): Fuente[] {
    return this.familias().find((f) => f.familia === this.familiaActual())?.estilos ?? []
  }

  etiquetaEstilo(f: Fuente): string {
    return etiquetaDeEstilo(f, tieneHomonimas(this.fuentes(), f))
  }

  // Cambiar de familia conserva el estilo si esa familia lo tiene (pasar de
  // Oswald Bold a Alegreya Bold, no a Alegreya Thin). Si no lo tiene, cae en
  // el peso más cercano — nunca en el primero de la lista, que sería un Thin
  // donde había un Black.
  cambiarFamilia(familia: string): void {
    const estilos = this.familias().find((f) => f.familia === familia)?.estilos ?? []
    if (estilos.length === 0) return
    const actual = this.fuentes().find((f) => f.ruta === this.fuente())
    const pesoBuscado = actual?.peso ?? 400
    const italicaBuscada = actual?.italica ?? false
    const exacta = estilos.find(
      (e) => e.peso === pesoBuscado && e.italica === italicaBuscada,
    )
    const elegida =
      exacta ??
      [...estilos].sort(
        (a, b) => Math.abs(a.peso - pesoBuscado) - Math.abs(b.peso - pesoBuscado),
      )[0]
    this.emitirFuente(elegida.ruta)
  }

  esFuentePropia(): boolean {
    return this.familiaActual() === ''
  }

  nombreFuentePropia(): string {
    return nombreDeArchivo(this.fuente())
  }

  // El campo era readonly: no se podía cambiar la fuente de un texto desde el
  // editor. Y como el render dibuja el archivo .ttf tal cual —`drawtext` no
  // sintetiza negrita ni cursiva—, elegir la fuente ES elegir el peso y el
  // estilo. Por eso el desplegable lista el archivo, no solo la familia:
  // `Oswald-bold.ttf` y `Oswald-regular.ttf` son la misma familia y distinto
  // peso.
  etiquetaFuente(f: Fuente): string {
    const archivo = f.ruta.split(/[\\/]/).pop() ?? f.ruta
    return f.familia && !archivo.toLowerCase().startsWith(f.familia.toLowerCase())
      ? `${f.familia} — ${archivo}`
      : archivo
  }

  fuenteEnBiblioteca(): boolean {
    return this.fuentes().some((f) => f.ruta === this.fuente())
  }

  nombreFuenteActual(): string {
    const ruta = this.fuente()
    return ruta.split(/[\\/]/).pop() ?? ruta
  }

  emitirFuente(ruta: string): void {
    this.cambio.emit({ fuente: ruta } as Partial<Capa>)
  }

  private campo<T>(nombre: string, porDefecto: T): T {
    const v = (this.capa() as unknown as Record<string, unknown>)[nombre]
    return (v ?? porDefecto) as T
  }

  fuente(): string {
    return this.campo('fuente', '')
  }
  mayusculas(): boolean {
    return this.campo('mayusculas', false)
  }
  opacidad(): number {
    return this.campo('opacidad', 1)
  }
  sombra(): boolean {
    return this.campo('sombra', false)
  }
  sombraDx(): number {
    return this.campo('sombra_dx', 0)
  }
  sombraDy(): number {
    return this.campo('sombra_dy', 0)
  }
  sombraColor(): string {
    return this.campo('sombra_color', '#000000')
  }
  sombraAlfa(): number {
    return this.campo('sombra_alfa', 255)
  }
  tamano(): number {
    return this.campo('tamano', 0)
  }
  color(): string {
    return this.campo('color', 'white')
  }
  lineas(): number {
    return this.campo('lineas', 0)
  }
  interlineado(): number {
    return this.campo('interlineado', 1)
  }
  anchor(): ZonaAnchor {
    return this.campo<ZonaAnchor>('anchor', 'abajo')
  }
  align(): ZonaAlign {
    return this.campo<ZonaAlign>('align', 'izquierda')
  }
  placa(): PlacaTipo {
    return this.campo<PlacaTipo>('placa', 'ninguna')
  }
  placaColor(): string {
    return this.campo('placa_color', '#000000')
  }
  placaAlfa(): number {
    return this.campo('placa_alfa', 1)
  }
  placaPad(): number {
    return this.campo('placa_pad', 0)
  }
  placaAlto(): number {
    return this.campo('placa_alto', 0)
  }
  halo(): boolean {
    return this.campo('halo', false)
  }
  haloColor(): string {
    return this.campo('halo_color', '#000000')
  }
  haloRadio(): number {
    return this.campo('halo_radio', 0)
  }

  emitirNumero(campo: string, valor: string): void {
    this.cambio.emit({ [campo]: +valor } as Partial<Capa>)
  }

  emitirTexto(campo: string, valor: string): void {
    this.cambio.emit({ [campo]: valor } as Partial<Capa>)
  }

  emitirBooleano(campo: string, valor: boolean): void {
    this.cambio.emit({ [campo]: valor } as Partial<Capa>)
  }
}
