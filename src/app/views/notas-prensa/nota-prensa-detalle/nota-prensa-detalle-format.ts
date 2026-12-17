import { DestinoWordpress } from '@/app/types'

// Primer párrafo del cuerpo (texto plano, doble salto de línea separa
// párrafos — mismo criterio que usa el backend para partir el post real).
// Usado en el panel de vista previa.
export function primerParrafo(cuerpo: string): string {
  const [primero] = cuerpo.trim().split(/\n\s*\n/)
  return (primero ?? '').trim()
}

// Bajada del panel de vista previa: el extracto manda si el usuario cargó
// uno, si no cae al primer párrafo del cuerpo (mismo criterio que WordPress
// aplica del lado del servidor cuando no se manda `extracto`).
export function bajadaPreview(cuerpo: string, extracto: string): string {
  const extractoLimpio = extracto.trim()
  return extractoLimpio || primerParrafo(cuerpo)
}

// Un DestinoWordpress deja de necesitar polling/WS una vez que llega a un
// estado del que solo se sale por acción explícita del usuario: 'publicado'
// no cambia solo, 'error' solo avanza vía reintentar() y 'despublicado'
// solo vuelve a moverse si se republica (ambas traen el destino actualizado
// en la respuesta HTTP directa, sin depender del socket).
// 'pendiente'/'publicando' sí pueden cambiar solos (el worker).
export function esDestinoTerminal(estado: DestinoWordpress['estado']): boolean {
  return estado === 'publicado' || estado === 'error' || estado === 'despublicado'
}

export function todosLosDestinosSonTerminales(destinos: DestinoWordpress[]): boolean {
  return destinos.length > 0 && destinos.every((d) => esDestinoTerminal(d.estado))
}

export type CambiosNota = { titulo?: string; cuerpo?: string; categoria_slug?: string; extracto?: string }

// Solo manda al backend los campos que realmente cambiaron respecto de los
// últimos valores guardados (contrato 2.3 — PATCH es parcial, mandar de más
// no rompe nada pero no hay motivo para hacerlo).
export function construirCambiosNota(
  actuales: { titulo: string; cuerpo: string; categoriaSlug: string; extracto: string },
  guardados: { titulo: string; cuerpo: string; categoriaSlug: string; extracto: string }
): CambiosNota {
  const cambios: CambiosNota = {}
  if (actuales.titulo !== guardados.titulo) cambios.titulo = actuales.titulo
  if (actuales.cuerpo !== guardados.cuerpo) cambios.cuerpo = actuales.cuerpo
  if (actuales.categoriaSlug !== guardados.categoriaSlug) cambios.categoria_slug = actuales.categoriaSlug
  if (actuales.extracto !== guardados.extracto) cambios.extracto = actuales.extracto
  return cambios
}
