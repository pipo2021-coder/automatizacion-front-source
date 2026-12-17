import { Pagina } from '@/app/types'

// Habilita el botón "Publicar" del formulario completo — a diferencia de
// esPublicable() (publicar-trabajo-format.ts, que valida un Destino ya
// creado), acá se valida el formulario ANTES de crear nada: archivo
// cargado, al menos una página, y caption+hashtag compartidos con
// contenido real (sin esto se publicaría un post vacío).
export function esPublicableFormulario(input: {
  archivo: File | null
  paginasIds: string[]
  captionCompartido: string
  hashtagsCompartidos: string[]
}): boolean {
  return (
    input.archivo !== null &&
    input.paginasIds.length > 0 &&
    input.captionCompartido.trim().length > 0 &&
    input.hashtagsCompartidos.length > 0
  )
}

// Variante para el modo 'link' (pegar el link de un post de TikTok/Facebook/
// Instagram en vez de subir un archivo — solo video). Mismas reglas que
// esPublicableFormulario, cambiando el requisito de archivo por una URL no
// vacía y ya validada (validarUrlOrigen, ver core/url-origen.ts).
export function esPublicableFormularioDesdeUrl(input: {
  url: string
  urlValida: boolean
  paginasIds: string[]
  captionCompartido: string
  hashtagsCompartidos: string[]
}): boolean {
  return (
    input.url.trim().length > 0 &&
    input.urlValida &&
    input.paginasIds.length > 0 &&
    input.captionCompartido.trim().length > 0 &&
    input.hashtagsCompartidos.length > 0
  )
}

type OverridePagina = { caption?: string; hashtags?: string[] }

// Herencia: una página sin entrada en `overrides` usa el caption/hashtags
// compartido tal cual — al estilo del override por render ya existente en
// publicar-trabajo (herencia en vivo, se corta apenas el usuario edita esa
// página puntual).
export function resolverCaption(paginaId: string, captionCompartido: string, overrides: Record<string, OverridePagina>): string {
  return overrides[paginaId]?.caption ?? captionCompartido
}

export function resolverHashtags(paginaId: string, hashtagsCompartidos: string[], overrides: Record<string, OverridePagina>): string[] {
  return overrides[paginaId]?.hashtags ?? hashtagsCompartidos
}

// Mismo criterio que tieneIdDeMeta() del backend: un id de Meta real es
// numérico — un placeholder de sembrado ('PENDIENTE', '') no cuenta como red.
function tieneIdDeMeta(id: string | undefined | null): boolean {
  return typeof id === 'string' && /^\d+$/.test(id.trim())
}

// Cuántos destinos nacen de una publicación directa: uno por red configurada
// de cada página (Facebook + Instagram si tiene los dos). Es el `n` con el
// que el backend valida la ventana (brief §3.2 bis), así que el mínimo de
// 20 s entre destinos se calcula contra esto, no contra la cantidad de páginas.
export function contarDestinosDirectos(paginas: Pick<Pagina, 'fb_page_id' | 'ig_business_id'>[]): number {
  return paginas.reduce((n, p) => n + (tieneIdDeMeta(p.fb_page_id) ? 1 : 0) + (tieneIdDeMeta(p.ig_business_id) ? 1 : 0), 0)
}

// Hora exacta (inicio === fin): un solo destino, o las dos redes de una
// sola página — misma regla que repartirEnVentana() del backend.
export function permiteHoraExactaDirecta(paginas: Pick<Pagina, 'fb_page_id' | 'ig_business_id'>[]): boolean {
  const n = contarDestinosDirectos(paginas)
  // Una página sin ninguna red no genera destinos: no cuenta como "otra página".
  const conRedes = paginas.filter((p) => contarDestinosDirectos([p]) > 0).length
  return n === 1 || (n === 2 && conRedes === 1)
}
