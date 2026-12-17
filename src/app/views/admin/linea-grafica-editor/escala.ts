// Conversión canónico <-> pantalla del editor de línea gráfica (fase 3).
// Funciones puras, sin Angular: nada de esto depende de un componente, así
// que se puede probar (y razonar) aislado del resto del editor.
//
// La regla que protegen (docs/plan-editor-capas-fase-3.md, Task 2 y regla 1
// del brief): el backend guarda TODO en coordenadas canónicas — el lienzo de
// referencia del formato (p. ej. 1080x1920) — y la pantalla dibuja ese mismo
// lienzo a otra escala, la que haga falta para caber en el ancho disponible
// del contenedor. Un valor de pantalla NUNCA se manda tal cual al backend:
// siempre pasa por `aCanonico` antes de guardarse.
//
// REDONDEAR UNA SOLA VEZ, AL FINAL. `Math.round(a*s) + Math.round(b*s)` no es
// `Math.round((a+b)*s)` — esa no-asociatividad ya causó dos bugs críticos en
// la fase 1 del backend (uno de ellos volvió recorte lo que debía ser
// letterbox en el 69% de las resoluciones de entrada reales, ver
// the project notes sección 6, "esLienzoCompleto"). Acá se traduce en
// una regla concreta para quien use estas funciones (Task 3/4): si hace falta
// una magnitud que es la SUMA de dos valores canónicos — p. ej. el borde
// derecho de una caja, `x + w` — hay que sumar primero en espacio canónico y
// convertir el resultado UNA vez, nunca convertir `x` y `w` por separado y
// sumar los píxeles de pantalla ya redondeados. Cada función de acá redondea
// una sola vez porque convierte un solo valor; la trampa vive en cómo se
// combinan sus resultados, no en ellas mismas.

// El factor de escala NO se redondea: es un divisor/multiplicador que se va
// a reusar en muchas conversiones (una por cada capa, por cada lado de cada
// caja), y redondearlo acá metería el mismo error de fondo — cada conversión
// posterior heredaría un escalón de más — en TODAS las capas del formato en
// vez de en una sola coordenada.
export function escalaPara(canvasAncho: number, contenedorAncho: number): number {
  return contenedorAncho / canvasAncho
}

// Canónico -> pantalla. Redondea porque el resultado se usa para plantar un
// elemento en el DOM (`px`), que no tiene subpíxeles útiles acá.
export function aPantalla(valor: number, escala: number): number {
  return Math.round(valor * escala)
}

// Pantalla -> canónico. Es la única puerta por la que un valor de pantalla
// puede terminar en el body de un PUT /linea-grafica/:formato — todo lo que
// el editor guarda pasa por acá.
export function aCanonico(valorPantalla: number, escala: number): number {
  return Math.round(valorPantalla / escala)
}
