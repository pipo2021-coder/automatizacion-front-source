import { Relleno } from '@/app/types'

// Traduce el relleno del modelo a un valor de `background` de CSS, para que el
// lienzo pinte lo mismo que va a pintar el render.
//
// Esto sube la credibilidad del lienzo, y por eso el editor gana AL MISMO
// TIEMPO un aviso de que la tipografía y el corte siguen siendo aproximados
// (spec §5.1). Un lienzo creíble que no dice dónde miente es peor que uno
// obviamente esquemático.
export function cssRelleno(relleno: Relleno): string {
  if (relleno.modo === 'solido') return relleno.color
  const paradas = relleno.stops
    .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
    .join(', ')
  // El `deg` no es opcional: sin unidad el navegador descarta la regla entera
  // y la forma sale transparente, sin ningún error.
  return `linear-gradient(${relleno.angulo}deg, ${paradas})`
}
