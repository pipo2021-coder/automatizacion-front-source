import { Caja } from './geometria'

export type Ajuste = {
  caja: Caja
  guiasX: number[]
  guiasY: number[]
}

// Tolerancia en PÍXELES DE PANTALLA. El llamador la convierte a canónicas con
// `aCanonico(TOLERANCIA_PX, escala)` antes de llamar: medida en canónicas, el
// snapping se volvería cada vez más agresivo al alejarse con el zoom.
export const TOLERANCIA_PX = 6

// Los tres puntos de interés de una caja en un eje: inicio, centro y fin.
function puntos(inicio: number, largo: number): number[] {
  return [inicio, inicio + largo / 2, inicio + largo]
}

// Devuelve el desplazamiento a aplicar en un eje, y la guía a dibujar, o null
// si ningún candidato entra en la tolerancia.
function mejorAjuste(
  propios: number[],
  candidatos: number[],
  tolerancia: number,
): { delta: number; guia: number } | null {
  let mejor: { delta: number; guia: number } | null = null
  for (const propio of propios) {
    for (const candidato of candidatos) {
      const distancia = Math.abs(candidato - propio)
      if (distancia > tolerancia) continue
      if (mejor === null || distancia < Math.abs(mejor.delta)) {
        mejor = { delta: candidato - propio, guia: candidato }
      }
    }
  }
  return mejor
}

// Pega la caja a los bordes y centros del lienzo y de las capas vecinas.
// Solo mueve: el tamaño nunca cambia (redimensionar es otra operación, y
// mezclarlas haría que arrastrar cerca de un borde deforme la capa).
export function ajustar(
  caja: Caja,
  vecinas: Caja[],
  lienzo: Caja,
  toleranciaCanonica: number,
): Ajuste {
  const candidatosX = [
    ...puntos(lienzo.x, lienzo.w),
    ...vecinas.flatMap((v) => puntos(v.x, v.w)),
  ]
  const candidatosY = [
    ...puntos(lienzo.y, lienzo.h),
    ...vecinas.flatMap((v) => puntos(v.y, v.h)),
  ]

  const ejeX = mejorAjuste(puntos(caja.x, caja.w), candidatosX, toleranciaCanonica)
  const ejeY = mejorAjuste(puntos(caja.y, caja.h), candidatosY, toleranciaCanonica)

  return {
    caja: {
      x: caja.x + (ejeX?.delta ?? 0),
      y: caja.y + (ejeY?.delta ?? 0),
      w: caja.w,
      h: caja.h,
    },
    guiasX: ejeX ? [ejeX.guia] : [],
    guiasY: ejeY ? [ejeY.guia] : [],
  }
}
