import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { Destino, ProgresoPublicacionesEvent } from '@/app/types'
import { Observable } from 'rxjs'
import { Ventana } from '@/app/core/programacion/ventana'

@Injectable({
  providedIn: 'root',
})
export class DestinosService {
  constructor(private http: HttpClient) {}

  preparar(trabajoId: string): Observable<Destino[]> {
    return this.http.post<Destino[]>(`${environment.apiUrl}/trabajos/${trabajoId}/destinos/preparar`, {})
  }

  listar(trabajoId: string): Observable<Destino[]> {
    return this.http.get<Destino[]>(`${environment.apiUrl}/trabajos/${trabajoId}/destinos`)
  }

  actualizar(
    trabajoId: string,
    destinoId: string,
    cambios: Partial<Pick<Destino, 'caption' | 'hashtags' | 'incluido' | 'tipo_publicacion'>>
  ): Observable<Destino> {
    return this.http.patch<Destino>(`${environment.apiUrl}/trabajos/${trabajoId}/destinos/${destinoId}`, cambios)
  }

  publicarDestino(trabajoId: string, destinoId: string): Observable<Destino> {
    return this.http.post<Destino>(`${environment.apiUrl}/trabajos/${trabajoId}/destinos/${destinoId}/publicar`, {})
  }

  publicarRender(trabajoId: string, renderId: string): Observable<Destino[]> {
    return this.http.post<Destino[]>(`${environment.apiUrl}/trabajos/${trabajoId}/renders/${renderId}/publicar`, {})
  }

  publicarTodo(trabajoId: string): Observable<Destino[]> {
    return this.http.post<Destino[]>(`${environment.apiUrl}/trabajos/${trabajoId}/publicar`, {})
  }

  // tono es independiente del tono usado al crear el trabajo (5.1 en
  // trabajos.service.crearTrabajo) — ausente = 'informal' (default del
  // backend), igual criterio que el resto de los campos opcionales.
  generarCaptionMasivo(trabajoId: string, caption: string, hashtags: string[], tono?: 'serio' | 'informal'): Observable<Destino[]> {
    const body: { caption: string; hashtags: string[]; tono?: 'serio' | 'informal' } = { caption, hashtags }
    if (tono) body.tono = tono
    return this.http.patch<Destino[]>(`${environment.apiUrl}/trabajos/${trabajoId}/destinos/caption-masivo`, body)
  }

  reintentar(trabajoId: string, destinoId: string): Observable<Destino> {
    return this.http.post<Destino>(`${environment.apiUrl}/trabajos/${trabajoId}/destinos/${destinoId}/reintentar`, {})
  }

  eliminarPublicacion(trabajoId: string, destinoId: string): Observable<Destino> {
    return this.http.delete<Destino>(`${environment.apiUrl}/trabajos/${trabajoId}/destinos/${destinoId}/publicacion`)
  }

  enProgreso(): Observable<ProgresoPublicacionesEvent[]> {
    return this.http.get<ProgresoPublicacionesEvent[]>(`${environment.apiUrl}/destinos/en-progreso`)
  }

  // Programación (brief §3.2). "Programar todo" toma los borradores incluidos
  // y además reprograma los que ya estaban programados. "Publicar todo" NO
  // toca los programados.
  programarTodo(trabajoId: string, ventana: Ventana): Observable<Destino[]> {
    return this.http.post<Destino[]>(`${environment.apiUrl}/trabajos/${trabajoId}/programar`, ventana)
  }

  programarRender(trabajoId: string, renderId: string, ventana: Ventana): Observable<Destino[]> {
    return this.http.post<Destino[]>(`${environment.apiUrl}/trabajos/${trabajoId}/renders/${renderId}/programar`, ventana)
  }

  // Una sola red: hora exacta, sin ventana.
  programarDestino(trabajoId: string, destinoId: string, fecha: string): Observable<Destino> {
    return this.http.post<Destino>(`${environment.apiUrl}/trabajos/${trabajoId}/destinos/${destinoId}/programar`, { fecha })
  }

  // El destino vuelve a 'borrador'.
  cancelarProgramacion(trabajoId: string, destinoId: string): Observable<Destino> {
    return this.http.delete<Destino>(`${environment.apiUrl}/trabajos/${trabajoId}/destinos/${destinoId}/programacion`)
  }

  cancelarProgramacionTrabajo(trabajoId: string): Observable<Destino[]> {
    return this.http.delete<Destino[]>(`${environment.apiUrl}/trabajos/${trabajoId}/programacion`)
  }
}
