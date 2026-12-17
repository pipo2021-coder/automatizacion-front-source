// Pila de deshacer/rehacer genérica. El editor la usa sobre `Capa[]` y no
// sobre el `DocumentoCapas` entero: `canonical_width`/`height` no cambian
// editando, y `capas_editadas_en` lo escribe el servidor — meterlos en el
// historial haría que deshacer "desguarde" algo que sí pasó.
export type Historial<T> = {
  pasado: T[]
  presente: T
  futuro: T[]
}

export const TOPE_HISTORIAL = 50

export function crear<T>(inicial: T): Historial<T> {
  return { pasado: [], presente: inicial, futuro: [] }
}

// Se llama al CONFIRMAR un cambio, no durante el gesto: un arrastre es una
// entrada de historial, no cuarenta.
export function empujar<T>(h: Historial<T>, siguiente: T, tope = TOPE_HISTORIAL): Historial<T> {
  const pasado = [...h.pasado, h.presente]
  // Al pasarse del tope se descarta el más viejo. El tope existe por memoria:
  // cada entrada es una copia completa de la pila de capas.
  if (pasado.length > tope) pasado.splice(0, pasado.length - tope)
  // `futuro: []` es la regla, no un descuido: un cambio nuevo después de
  // deshacer mata la rama de rehacer.
  return { pasado, presente: siguiente, futuro: [] }
}

export function deshacer<T>(h: Historial<T>): Historial<T> {
  if (h.pasado.length === 0) return h
  const pasado = [...h.pasado]
  const presente = pasado.pop() as T
  return { pasado, presente, futuro: [h.presente, ...h.futuro] }
}

export function rehacer<T>(h: Historial<T>): Historial<T> {
  if (h.futuro.length === 0) return h
  const [presente, ...futuro] = h.futuro
  return { pasado: [...h.pasado, h.presente], presente, futuro }
}

export function puedeDeshacer<T>(h: Historial<T>): boolean {
  return h.pasado.length > 0
}

export function puedeRehacer<T>(h: Historial<T>): boolean {
  return h.futuro.length > 0
}
