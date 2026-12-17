// Validación client-side de la URL de origen para "crear render desde link".
// El backend es la fuente de verdad (valida el dominio en el POST), pero
// validar acá mejora la UX: se deshabilita el submit y se marca el input
// antes de mandar un link que igual sería rechazado con 400.
//
// Dominios aceptados (mismos que el backend): TikTok (tiktok.com, incluido
// vm.tiktok.com), Facebook (facebook.com, fb.watch, fb.com) e Instagram
// (instagram.com, instagr.am). Solo aplica a video.

export type PlataformaOrigen = 'tiktok' | 'facebook' | 'instagram'

const DOMINIOS: { plataforma: PlataformaOrigen; hosts: string[] }[] = [
  { plataforma: 'tiktok', hosts: ['tiktok.com'] },
  { plataforma: 'facebook', hosts: ['facebook.com', 'fb.watch', 'fb.com'] },
  { plataforma: 'instagram', hosts: ['instagram.com', 'instagr.am'] },
]

// Devuelve `valida: true` + la plataforma detectada si la URL es http/https y
// su host pertenece (o es subdominio) de alguno de los dominios aceptados.
// Cualquier otra cosa (URL malformada, protocolo raro, dominio no soportado)
// devuelve `valida: false` sin plataforma.
export function validarUrlOrigen(valor: string): { valida: boolean; plataforma?: PlataformaOrigen } {
  let url: URL
  try {
    url = new URL(valor.trim())
  } catch {
    return { valida: false }
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { valida: false }

  const host = url.hostname.toLowerCase()
  for (const { plataforma, hosts } of DOMINIOS) {
    if (hosts.some((h) => host === h || host.endsWith('.' + h))) {
      return { valida: true, plataforma }
    }
  }
  return { valida: false }
}
