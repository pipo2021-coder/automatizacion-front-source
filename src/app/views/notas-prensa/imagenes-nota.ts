// Validación y reparto de las imágenes de una nota de prensa.
//
// Una nota acepta hasta 50 imágenes que el backend reparte round-robin
// entre las páginas elegidas (página 1 → imagen 1, página 2 → imagen 2, …,
// y al agotarse vuelve a la primera).
//
// La validación client-side NO es cosmética: el backend descarta en
// silencio los archivos de extensión inválida — sin error, sin aviso. Si
// alguien sube 7 válidas y 3 inválidas, la nota se crea con 7 y nadie se
// entera de las otras 3. Este chequeo es la única alerta que el usuario ve.

export const MAX_IMAGENES = 50
export const MAX_BYTES_IMAGEN = 10 * 1024 * 1024
export const EXTENSIONES_IMAGEN = ['.png', '.jpg', '.jpeg', '.webp']

export interface RechazoImagen {
  nombre: string
  motivo: string
}

export interface ResultadoValidacionImagenes {
  aceptadas: File[]
  rechazos: RechazoImagen[]
}

export function extensionValida(nombre: string): boolean {
  const enMinusculas = nombre.toLowerCase()
  return EXTENSIONES_IMAGEN.some((ext) => enMinusculas.endsWith(ext))
}

// Valida los archivos recién elegidos contra las reglas del backend y
// contra lo que el usuario ya tenía seleccionado (el cupo de 50 y los
// duplicados se cuentan sobre el total, no sobre cada tanda).
export function validarImagenes(nuevas: File[], yaElegidas: File[] = []): ResultadoValidacionImagenes {
  const aceptadas: File[] = []
  const rechazos: RechazoImagen[] = []

  const clave = (f: File) => `${f.name}:${f.size}`
  const vistas = new Set(yaElegidas.map(clave))
  let cupo = MAX_IMAGENES - yaElegidas.length

  for (const archivo of nuevas) {
    if (!extensionValida(archivo.name)) {
      rechazos.push({ nombre: archivo.name, motivo: `formato no admitido (solo ${EXTENSIONES_IMAGEN.join(', ')})` })
      continue
    }

    if (archivo.size > MAX_BYTES_IMAGEN) {
      rechazos.push({ nombre: archivo.name, motivo: 'pesa más de 10 MB' })
      continue
    }

    if (vistas.has(clave(archivo))) {
      rechazos.push({ nombre: archivo.name, motivo: 'ya estaba en la lista' })
      continue
    }

    if (cupo <= 0) {
      rechazos.push({ nombre: archivo.name, motivo: `se superó el máximo de ${MAX_IMAGENES} imágenes` })
      continue
    }

    vistas.add(clave(archivo))
    cupo--
    aceptadas.push(archivo)
  }

  return { aceptadas, rechazos }
}

// Índice de la imagen que le toca a la página en la posición dada, con el
// mismo round-robin que aplica el backend.
export function indiceImagenDePagina(indicePagina: number, cantidadImagenes: number): number {
  if (cantidadImagenes <= 0) return 0
  return indicePagina % cantidadImagenes
}

// Cuántas páginas le tocan a cada imagen — para poder anticipar el reparto
// en la pantalla de crear, antes de mandar nada.
export function paginasPorImagen(cantidadImagenes: number, cantidadPaginas: number): number[] {
  if (cantidadImagenes <= 0) return []

  const conteos = new Array<number>(cantidadImagenes).fill(0)
  for (let i = 0; i < cantidadPaginas; i++) {
    conteos[indiceImagenDePagina(i, cantidadImagenes)]++
  }
  return conteos
}

// "nota-prensa-1712345.jpg" a partir de un path del backend — el detalle
// no puede mostrar la imagen (no hay endpoint que la sirva), pero sí decir
// cuál le tocó a cada página.
export function nombreDeArchivo(path: string): string {
  return path.split('/').pop() ?? path
}
