export function hashtagsATexto(hashtags: string[]): string {
  return hashtags.join(' ')
}

export function textoAHashtags(texto: string): string[] {
  return texto.split(/\s+/).filter(Boolean)
}

// Un destino solo es publicable si, además de estar en borrador+incluido,
// tiene contenido real: caption con texto (no solo espacios en blanco) y
// al menos un hashtag. Sin esto, "publicar" mandaría un post vacío.
export function esPublicable(destino: { estado: string; incluido: boolean; caption: string; hashtags: string[] }): boolean {
  return destino.estado === 'borrador' && destino.incluido && destino.caption.trim().length > 0 && destino.hashtags.length > 0
}

// Un destino 'programado' sigue siendo editable (caption, hashtags, tipo,
// incluido) igual que un borrador — brief §2.
export function esEditable(estado: string): boolean {
  return estado === 'borrador' || estado === 'programado'
}

// Lo que "Publicar render" (POST .../renders/:id/publicar) suelta: los
// borradores Y los programados del render, con contenido (brief §3.2). Es
// el mismo conjunto que esProgramable(); tiene nombre propio porque
// "Publicar todo" usa esPublicable() y NO toca programados.
export function esPublicableEnRender(destino: { estado: string; incluido: boolean; caption: string; hashtags: string[] }): boolean {
  return esProgramable(destino)
}

// "incluido" es la excepción a esEditable(): sobre un 'programado' el
// backend responde 400 a incluido:false, porque el liberador suelta todo lo
// programado sin mirar ese campo y excluirlo así lo publicaría igual (brief
// §3.2). Para excluir un programado primero se cancela la programación.
export function esIncluidoEditable(estado: string): boolean {
  return estado === 'borrador'
}

// Mismo requisito de contenido que esPublicable(), pero aceptando también
// los ya programados: "Programar todo" los reprograma, y "Publicar ahora"
// sobre un programado usa el endpoint de publicar que ya existe.
export function esProgramable(destino: { estado: string; incluido: boolean; caption: string; hashtags: string[] }): boolean {
  return esEditable(destino.estado) && destino.incluido && destino.caption.trim().length > 0 && destino.hashtags.length > 0
}

function aPascalCaseHashtag(texto: string): string {
  const sinAcentos = texto.normalize('NFD').replace(new RegExp('[\\u0300-\\u036f]', 'g'), '')
  const tokens = sinAcentos.split(/[^a-zA-Z0-9]+/).filter(Boolean)
  if (tokens.length === 0) return ''
  const pascalCase = tokens.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join('')
  return `#${pascalCase}`
}

// Hashtag por defecto de un render, derivado del nombre de su página —
// PascalCase sin espacios ni acentos (ej. "Alteño Alerta" → "#AltenoAlerta").
// Si el nombre no tiene ningún carácter alfanumérico (vacío, solo símbolos),
// devuelve '' — el llamador no agrega nada en ese caso.
export function hashtagPagina(nombre: string): string {
  return aPascalCaseHashtag(nombre)
}

// Mismo criterio que hashtagPagina, pero a partir de la región de la página
// (ej. "La Paz" → "#LaPaz"). region es opcional (páginas viejas no lo
// tienen poblado) — sin región, devuelve '' y el llamador no agrega nada.
export function hashtagRegion(region: string | undefined): string {
  return region ? aPascalCaseHashtag(region) : ''
}

// Agrega `tag` al final de `hashtags` si no está ya (comparación exacta de
// string) y no es vacío — usado para sumar el hashtag de página encima de
// los hashtags compartidos, sin pisarlos ni duplicar.
export function agregarHashtagPagina(hashtags: string[], tag: string): string[] {
  if (!tag || hashtags.includes(tag)) return hashtags
  return [...hashtags, tag]
}
