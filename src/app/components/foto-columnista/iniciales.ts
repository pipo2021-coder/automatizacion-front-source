// Iniciales para el avatar de un columnista sin foto. Es UI de esta app: no
// se sube al backend ni viaja a los sitios WordPress (donde una imagen
// inventada quedaría invisible en modo oscuro, ver brief sección 2).
export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '—'

  const primera = partes[0][0]
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : ''
  return (primera + ultima).toUpperCase()
}
