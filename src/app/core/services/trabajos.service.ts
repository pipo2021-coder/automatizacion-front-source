import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { Paginado, RenderJob, Trabajo, TrabajoConRenders } from '@/app/types'
import { Observable } from 'rxjs'
import { Ventana } from '@/app/core/programacion/ventana'

@Injectable({
  providedIn: 'root',
})
export class TrabajosService {
  constructor(private http: HttpClient) {}

  crearTrabajo(
    archivo: File,
    contexto: string,
    paginasIds: string[],
    modoRender?: 'normal' | 'ventana',
    tono?: 'serio' | 'informal'
  ): Observable<Trabajo> {
    const formData = new FormData()
    formData.append('archivo', archivo)
    formData.append('contexto', contexto)
    formData.append('paginasIds', JSON.stringify(paginasIds))
    if (modoRender) {
      formData.append('modoRender', modoRender)
    }
    if (tono) {
      formData.append('tono', tono)
    }

    return this.http.post<Trabajo>(`${environment.apiUrl}/trabajos`, formData)
  }

  // Gemelo de crearTrabajo, pero desde el link de un post (TikTok/FB/IG) en
  // vez de un archivo — JSON, no multipart. El backend descarga el video sin
  // marca de agua y sigue el mismo flujo. Solo aplica a video. El Trabajo
  // vuelve en estado 'descargando', sin input_path todavía.
  crearTrabajoDesdeUrl(
    url: string,
    contexto: string,
    paginasIds: string[],
    modoRender?: 'normal' | 'ventana',
    tono?: 'serio' | 'informal'
  ): Observable<Trabajo> {
    const body: Record<string, unknown> = { url, contexto, paginasIds }
    if (modoRender) body['modoRender'] = modoRender
    if (tono) body['tono'] = tono

    return this.http.post<Trabajo>(`${environment.apiUrl}/trabajos/desde-url`, body)
  }

  // Sin ?page el backend devuelve el array plano de siempre — lo usa el
  // widget de progreso, que necesita ver todos los trabajos en curso, no
  // una página.
  listarTrabajos(): Observable<Trabajo[]> {
    return this.http.get<Trabajo[]>(`${environment.apiUrl}/trabajos`)
  }

  listarTrabajosPaginado(page: number, limit: number): Observable<Paginado<Trabajo>> {
    return this.http.get<Paginado<Trabajo>>(`${environment.apiUrl}/trabajos`, { params: { page, limit } })
  }

  obtenerTrabajo(id: string): Observable<TrabajoConRenders> {
    return this.http.get<TrabajoConRenders>(`${environment.apiUrl}/trabajos/${id}`)
  }

  decidirRender(id: string, estado: 'aceptado' | 'descartado' | 'guardado'): Observable<RenderJob> {
    return this.http.patch<RenderJob>(`${environment.apiUrl}/renders/${id}`, { estado })
  }

  // Siempre el thumbnail liviano (1 frame para video, la imagen tal cual
  // para imagen) — nunca el archivo completo, para no bajar varios MB por
  // cada card de la grilla.
  obtenerPreview(renderId: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/renders/${renderId}/preview?thumbnail=true`, { responseType: 'blob' })
  }

  // Descarga individual: el archivo completo ya renderizado (no el
  // thumbnail liviano de obtenerPreview).
  descargarRender(renderId: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/renders/${renderId}/descargar`, { responseType: 'blob' })
  }

  // Descarga masiva: un .zip con todos los renders disponibles del
  // trabajo (arma el zip en el backend, un solo request).
  descargarTodos(trabajoId: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/trabajos/${trabajoId}/descargar-todos`, { responseType: 'blob' })
  }

  // Publicación directa: sube el archivo tal cual, sin pasar por
  // render-service — el backend crea el Trabajo + RenderJobs ya
  // 'aceptado' + Destinos ya preparados y publicando (ver sección 3.3 de
  // the design notes).
  crearTrabajoDirecto(
    archivo: File,
    paginasIds: string[],
    captionCompartido: string,
    hashtagsCompartidos: string[],
    overridesPorPagina: Record<string, { caption?: string; hashtags?: string[] }>,
    ventana?: Ventana
  ): Observable<Trabajo> {
    const formData = new FormData()
    formData.append('archivo', archivo)
    formData.append('paginasIds', JSON.stringify(paginasIds))
    formData.append('captionCompartido', captionCompartido)
    formData.append('hashtagsCompartidos', JSON.stringify(hashtagsCompartidos))
    formData.append('overridesPorPagina', JSON.stringify(overridesPorPagina))
    // Programación (brief §3.2 bis): los dos campos o ninguno. Con ventana,
    // los destinos nacen 'programado' en vez de publicarse al instante.
    if (ventana) {
      formData.append('programar_inicio', ventana.inicio)
      formData.append('programar_fin', ventana.fin)
    }

    return this.http.post<Trabajo>(`${environment.apiUrl}/trabajos/directo`, formData)
  }

  // Gemelo de crearTrabajoDirecto, pero desde un link (TikTok/FB/IG) en vez
  // de un archivo — JSON, no multipart. El backend descarga el video y, al
  // terminar, crea los renders ya 'aceptado' y encola la publicación. El
  // Trabajo vuelve en estado 'descargando', modo 'directo'.
  crearTrabajoDirectoDesdeUrl(
    url: string,
    paginasIds: string[],
    captionCompartido: string,
    hashtagsCompartidos: string[],
    overridesPorPagina: Record<string, { caption?: string; hashtags?: string[] }>,
    ventana?: Ventana
  ): Observable<Trabajo> {
    return this.http.post<Trabajo>(`${environment.apiUrl}/trabajos/directo/desde-url`, {
      url,
      paginasIds,
      captionCompartido,
      hashtagsCompartidos,
      overridesPorPagina,
      ...(ventana && { programar_inicio: ventana.inicio, programar_fin: ventana.fin }),
    })
  }
}
