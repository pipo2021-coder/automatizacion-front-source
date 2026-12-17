// El array de capas va de ABAJO hacia ARRIBA: el índice 0 es la capa que el
// render dibuja primero (la de más abajo). El panel de capas la muestra
// invertida, porque en un panel lo de abajo va abajo. Esta función es el
// único puente entre los dos sistemas: el índice que devuelve el CDK es de la
// lista MOSTRADA y no sirve tal cual para tocar el array.
export function indiceReal(indiceMostrado: number, total: number): number {
  return total - 1 - indiceMostrado
}

// Mover con corrimiento (lo que hace `moveItemInArray` del CDK), no swap.
// Se reimplementa acá en vez de importar el helper del CDK porque ese muta
// el array que recibe, y las señales comparan por referencia: mutar el array
// del documento no dispararía el redibujado.
export function moverEnArray<T>(items: T[], desde: number, hasta: number): T[] {
  const copia = [...items]
  const [elemento] = copia.splice(desde, 1)
  copia.splice(hasta, 0, elemento)
  return copia
}
