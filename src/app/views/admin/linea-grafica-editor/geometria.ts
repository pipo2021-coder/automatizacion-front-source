import { aCanonico } from './escala'

export type Caja = { x: number; y: number; w: number; h: number }

// Los 8 tiradores por punto cardinal: 'o' = oeste = borde izquierdo.
export type Tirador = 'n' | 's' | 'e' | 'o' | 'ne' | 'no' | 'se' | 'so'

export const TIRADORES: readonly Tirador[] = ['no', 'n', 'ne', 'o', 'e', 'so', 's', 'se']

// Una capa de 0 canónicas de ancho no se puede volver a agarrar con el mouse.
export const MINIMO_CANONICO = 1

// Redimensiona una caja desde uno de sus tiradores.
//
// REGLA (ver escala.ts): el desplazamiento llega en PÍXELES DE PANTALLA y se
// convierte a canónicas UNA sola vez, acá. Después toda la aritmética es
// canónica. Convertir la posición final de pantalla —que ya es una suma de
// píxeles redondeados— metería el error de no-asociatividad.
//
// Los tiradores oeste y norte mueven el origen Y compensan el tamaño, para
// que el borde opuesto quede quieto: es lo que el usuario ve y espera.
export function redimensionar(
  inicial: Caja,
  tirador: Tirador,
  dxPantalla: number,
  dyPantalla: number,
  escala: number,
  proporcion: boolean,
): Caja {
  const dx = aCanonico(dxPantalla, escala)
  const dy = aCanonico(dyPantalla, escala)

  let { x, y, w, h } = inicial

  if (tirador.includes('e')) {
    w = inicial.w + dx
  } else if (tirador.includes('o')) {
    // El borde derecho (x + w) es invariante: se calcula primero y de ahí sale
    // el ancho, en vez de mover x y ajustar w por separado.
    const derecha = inicial.x + inicial.w
    x = inicial.x + dx
    w = derecha - x
  }

  if (tirador.includes('s')) {
    h = inicial.h + dy
  } else if (tirador.includes('n')) {
    const abajo = inicial.y + inicial.h
    y = inicial.y + dy
    h = abajo - y
  }

  // Con proporción, manda el ancho y el alto lo sigue. Se aplica antes de los
  // mínimos para que el recorte por mínimo no deforme la relación en silencio.
  if (proporcion && inicial.h !== 0) {
    const relacion = inicial.w / inicial.h
    h = Math.round(w / relacion)
    if (tirador.includes('n')) y = inicial.y + inicial.h - h
  }

  if (w < MINIMO_CANONICO) {
    if (tirador.includes('o')) x = inicial.x + inicial.w - MINIMO_CANONICO
    w = MINIMO_CANONICO
  }
  if (h < MINIMO_CANONICO) {
    if (tirador.includes('n')) y = inicial.y + inicial.h - MINIMO_CANONICO
    h = MINIMO_CANONICO
  }

  return { x, y, w, h }
}
