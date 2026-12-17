import { CambiosColumna } from '@core/services/columnas.service'

export type ValoresColumna = {
  columnistaId: string
  titulo: string
  cuerpoHtml: string
  extracto: string
}

/**
 * Solo manda al backend los campos que realmente cambiaron. `paginas_ids`
 * nunca viaja: el PATCH no lo acepta (los medios de una columna no se
 * cambian después de crearla).
 */
export function construirCambiosColumna(actuales: ValoresColumna, guardados: ValoresColumna): CambiosColumna {
  const cambios: CambiosColumna = {}
  if (actuales.columnistaId !== guardados.columnistaId) cambios.columnista_id = actuales.columnistaId
  if (actuales.titulo !== guardados.titulo) cambios.titulo = actuales.titulo
  if (actuales.cuerpoHtml !== guardados.cuerpoHtml) cambios.cuerpo_html = actuales.cuerpoHtml
  if (actuales.extracto !== guardados.extracto) cambios.extracto = actuales.extracto
  return cambios
}

/**
 * Un editor "vacío" de Quill no es una cadena vacía: es '<p><br></p>'.
 * Sin esto, el botón de publicar se habilitaría con una columna en blanco.
 */
export function cuerpoTieneTexto(html: string): boolean {
  const sinEtiquetas = html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()
  return sinEtiquetas.length > 0
}
