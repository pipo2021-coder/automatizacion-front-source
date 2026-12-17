// Cómo se DIBUJA una zona de texto (título, bajada, chip) en el lienzo.
//
// El editor venía pintando las tres como texto blanco pelado: ignoraba el
// color de la capa, la placa que va detrás de cada línea, el halo, el
// anclaje y la alineación. Con eso, abrir una página no mostraba su diseño
// — mostraba texto suelto sobre gris, que es justo lo que un editor visual
// no puede hacer.
//
// Los valores y las unidades salen de las páginas REALES, no de suposiciones:
// Noticiero Millenials trae `placa: 'pildora'`, `placa_color: '#8234E2'`,
// `placa_alfa: 255`, `placa_pad: 22`, `placa_alto: 88`; Alteño Alerta trae un
// chip `relleno_color: '#E3241D'`, `radio: 25`, `pad_x: 22`.
//
// Sigue valiendo la regla 2 del componente: el CORTE de líneas y el TAMAÑO de
// fuente los decide `/medir`. Este módulo solo dice de qué color y sobre qué
// fondo va cada línea que el backend ya cortó.

// Campos que este módulo lee. Es un subconjunto laxo de `CapaTitulo`/
// `CapaBajada`/`CapaChip` a propósito: las tres comparten estos nombres, y
// tipar contra la unión obligaría a un narrowing que no aporta nada acá.
export type ZonaTextoCss = {
  fuente?: string
  color?: string
  align?: 'izquierda' | 'centro' | 'derecha'
  mayusculas?: boolean
  opacidad?: number
  sombra?: boolean
  sombra_dx?: number
  sombra_dy?: number
  sombra_color?: string
  sombra_alfa?: number
  anchor?: 'arriba' | 'abajo'
  interlineado?: number
  placa?: 'ninguna' | 'caja' | 'pildora'
  placa_color?: string
  placa_alfa?: number
  placa_pad?: number
  placa_alto?: number
  halo?: boolean
  halo_color?: string
  halo_radio?: number
  // Solo chip.
  pad_x?: number
  relleno_color?: string
  radio?: number
}

// `resolverPlaca()` del backend (construir-pasos.ts) es TODO-O-NADA: si falta
// cualquiera de los 5 campos, no dibuja placa. El editor tiene que descartarla
// igual, o prometería un fondo que el render no va a poner.
export function hayPlaca(capa: ZonaTextoCss): boolean {
  return (
    capa.placa !== undefined &&
    capa.placa !== 'ninguna' &&
    capa.placa_color !== undefined &&
    capa.placa_alfa !== undefined &&
    capa.placa_pad !== undefined &&
    capa.placa_alto !== undefined
  )
}

// `placa_alfa` viene en **0..255**, no en 0..1 como el `opacity` de CSS
// (medido contra las páginas reales: las que declaran placa traen 255, o sea
// opaca). Dividirlo mal deja toda placa prácticamente invisible.
export function cssColorPlaca(color: string, alfa: number): string {
  const rgb = aRgb(color)
  // Un color con nombre ('white', 'red') no se puede componer con alfa sin
  // parsearlo: se devuelve tal cual. Es fiel mientras la placa sea opaca, que
  // es el único caso que existe hoy en las páginas cargadas.
  if (!rgb) return color
  const a = Math.max(0, Math.min(1, alfa / 255))
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Number(a.toFixed(3))})`
}

// Una píldora es un rectángulo con el radio a la mitad de su alto — mismo
// cálculo que `zona-texto-builder.ts` hace antes de rasterizar la placa.
// Una caja es el mismo rectángulo con las esquinas vivas.
export function radioPlaca(capa: ZonaTextoCss, altoPx: number): number {
  return capa.placa === 'pildora' ? Math.round(altoPx / 2) : 0
}

// El halo del render es un contorno alrededor del glifo. `text-shadow` en
// cuatro direcciones es la aproximación honesta que el navegador permite.
export function cssHalo(capa: ZonaTextoCss): string {
  if (!capa.halo) return 'none'
  const color = capa.halo_color ?? '#000000'
  const r = capa.halo_radio ?? 2
  return [`${r}px 0`, `-${r}px 0`, `0 ${r}px`, `0 -${r}px`]
    .map((d) => `${d} ${r}px ${color}`)
    .join(', ')
}

// El chip lleva su propia píldora, con campos distintos de los de la placa
// (`relleno_color`/`radio`/`pad_x`, no `placa_*`) — están separados a
// propósito del lado del backend y renombrarlos acá los volvería a mezclar.
export function hayPildoraChip(capa: ZonaTextoCss): boolean {
  return capa.relleno_color !== undefined
}

// Cómo ancla el render cada alineación, leído de `ffmpeg-command.ts`:
//
//   izquierda → x                 (borde izquierdo en x)
//   centro    → x - text_w/2      (centrado SOBRE x, NO sobre el centro de la caja)
//   derecha   → (x + w) - text_w  (borde derecho en x + w)
//
// El 'centro' es la trampa: es una convención heredada de `text_x` que se
// conservó para no mover el render de las 9 páginas con titular centrado.
// Dibujarlo con el centro de la caja —que es lo que sale natural en CSS—
// desplaza el texto media caja respecto del render.
export type AnclajeHorizontal = 'izquierda' | 'centro-sobre-x' | 'derecha'

export function anclajeHorizontal(capa: ZonaTextoCss): AnclajeHorizontal {
  if (capa.align === 'centro') return 'centro-sobre-x'
  if (capa.align === 'derecha') return 'derecha'
  return 'izquierda'
}

export function alineaCentro(capa: ZonaTextoCss): boolean {
  return capa.align === 'centro'
}

// `sombra_alfa` va en 0..255 como `placa_alfa`, no en 0..1 como `opacidad`.
// Sin desplazamiento el render no la dibuja, así que el lienzo tampoco.
export function cssSombraTexto(capa: ZonaTextoCss): string {
  if (!capa.sombra) return 'none'
  const dx = capa.sombra_dx ?? 0
  const dy = capa.sombra_dy ?? 0
  if (dx === 0 && dy === 0) return 'none'
  const color = cssColorPlaca(capa.sombra_color ?? '#000000', capa.sombra_alfa ?? 255)
  return `${dx}px ${dy}px 0 ${color}`
}

export function aplicarMayusculas(texto: string, capa: ZonaTextoCss): string {
  return capa.mayusculas ? texto.toLocaleUpperCase('es') : texto
}

// `anchor` decide contra qué borde de la caja crece el bloque de texto. El
// lienzo lo anclaba SIEMPRE abajo, así que toda bajada con `anchor: 'arriba'`
// (el caso de las dos páginas reales que miré) se dibujaba en el lugar
// equivocado dentro de su propia caja.
export function anclaAbajo(capa: ZonaTextoCss): boolean {
  return capa.anchor !== 'arriba'
}

function aRgb(color: string): [number, number, number] | null {
  const hex = color.trim().replace('#', '')
  const completo =
    hex.length === 3
      ? hex
          .split('')
          .map((c) => c + c)
          .join('')
      : hex
  if (!/^[0-9a-fA-F]{6}$/.test(completo)) return null
  return [
    parseInt(completo.slice(0, 2), 16),
    parseInt(completo.slice(2, 4), 16),
    parseInt(completo.slice(4, 6), 16),
  ]
}
