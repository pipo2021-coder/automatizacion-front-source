// Límites del backend (brief sección 2): png, jpg, jpeg o webp, hasta 10 MB.
const TIPOS = ['image/png', 'image/jpeg', 'image/webp']
const MAX_BYTES = 10 * 1024 * 1024

/** Devuelve el mensaje de error, o null si la foto sirve. */
export function validarFoto(archivo: File): string | null {
  if (!TIPOS.includes(archivo.type)) {
    return 'La foto tiene que ser PNG, JPG o WEBP.'
  }
  if (archivo.size > MAX_BYTES) {
    return 'La foto no puede pesar más de 10 MB.'
  }
  return null
}
