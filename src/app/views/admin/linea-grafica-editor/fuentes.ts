import { Fuente } from '@/app/types'

// Agrupa la biblioteca de fuentes en familia → estilos, que es lo que hace
// usable un selector de tipografías. Plano, las 49 fuentes reales son una
// lista imposible de recorrer; agrupadas quedan 16 familias.
//
// Nada de esto se calcula a ojo desde el nombre del archivo: `familia`,
// `subfamilia` y `peso` los resuelve el backend leyendo el `.ttf`, y ya
// contemplan que hay archivos Black que declaran peso 400 en su tabla OS/2.
// Acá solo se agrupa y se ordena.

export type FamiliaDeFuentes = {
  familia: string
  estilos: Fuente[]
}

// Dos fuentes distintas pueden compartir familia + subfamilia: pasa hoy con
// "Archivo Black", que tiene cuatro entradas (dos byte-idénticas). El backend
// no las esconde porque alguna puede estar en uso, así que el que desambigua
// es el editor, con el nombre de archivo.
export function nombreDeArchivo(ruta: string): string {
  return ruta.split(/[\\/]/).pop() ?? ruta
}

export function etiquetaDeEstilo(fuente: Fuente, hayHomonimas: boolean): string {
  const base = fuente.subfamilia || 'Regular'
  return hayHomonimas ? `${base} (${nombreDeArchivo(fuente.ruta)})` : base
}

// Cuántas fuentes de la lista comparten familia + subfamilia con ésta.
export function tieneHomonimas(fuentes: Fuente[], fuente: Fuente): boolean {
  return (
    fuentes.filter(
      (f) => f.familia === fuente.familia && f.subfamilia === fuente.subfamilia,
    ).length > 1
  )
}

// Orden de los estilos DENTRO de una familia: por peso, y a igual peso la
// redonda antes que la cursiva. Ordenar alfabéticamente pondría "Black"
// primero y "Thin" al final, que es exactamente al revés de como se lee una
// familia tipográfica.
export function agruparPorFamilia(fuentes: Fuente[]): FamiliaDeFuentes[] {
  const porFamilia = new Map<string, Fuente[]>()
  for (const fuente of fuentes) {
    const clave = fuente.familia || nombreDeArchivo(fuente.ruta)
    const lista = porFamilia.get(clave)
    if (lista) lista.push(fuente)
    else porFamilia.set(clave, [fuente])
  }

  return [...porFamilia.entries()]
    .map(([familia, estilos]) => ({
      familia,
      estilos: [...estilos].sort(
        (a, b) => a.peso - b.peso || Number(a.italica) - Number(b.italica),
      ),
    }))
    .sort((a, b) => a.familia.localeCompare(b.familia, 'es'))
}

// La familia a la que pertenece la fuente actualmente elegida. Se busca por
// `ruta` porque es lo que la capa guarda; si no está en la biblioteca (una
// fuente propia de la página, que llegó por el `.zip`), no hay familia.
export function familiaDe(fuentes: Fuente[], ruta: string): string | null {
  return fuentes.find((f) => f.ruta === ruta)?.familia ?? null
}
