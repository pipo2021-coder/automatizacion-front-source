import { HttpClient, HttpParams } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { AccionSlot, CandidatoPortada, EdicionPortada, ResultadoEnvioPortada, ResumenPortada, TableroDia, TextosDeSlot } from '@/app/types'
import { Observable } from 'rxjs'

// Contrato de /portadas/* del orchestrator (docs/brief-portadas-frontend.md,
// sección 4). Los errores suben tal cual al componente: el tablero muestra
// 409 y 502 distinto de un error genérico, y esa decisión no es del service.
@Injectable({
  providedIn: 'root',
})
export class PortadasService {
  constructor(private http: HttpClient) {}

  tablero(paginaId: string): Observable<TableroDia> {
    return this.http.get<TableroDia>(`${environment.apiUrl}/portadas/${paginaId}/tablero`)
  }

  // Las tres acciones devuelven el TableroDia completo actualizado: el
  // componente pisa su estado con la respuesta, nunca hace refetch.
  patchSlot(paginaId: string, accion: AccionSlot): Observable<TableroDia> {
    return this.http.patch<TableroDia>(`${environment.apiUrl}/portadas/${paginaId}/slots`, accion)
  }

  // Devuelve image/jpeg binario, no JSON. Hay que armar un objectURL en el
  // componente porque el endpoint exige Authorization: Bearer y un <img src>
  // no manda headers custom.
  preview(paginaId: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/portadas/${paginaId}/preview`, { responseType: 'blob' })
  }

  // forzar=true reenvía aunque ya se haya enviado hoy — el grupo de WhatsApp
  // la recibe de nuevo, así que la UI tiene que confirmarlo antes.
  enviar(paginaId: string, forzar = false): Observable<ResultadoEnvioPortada> {
    const url = `${environment.apiUrl}/portadas/${paginaId}/enviar${forzar ? '?forzar=true' : ''}`
    return this.http.post<ResultadoEnvioPortada>(url, {})
  }

  // Estado de todos los medios de una. Es lento (~11 s en producción): quien
  // lo llame no debe bloquear la pantalla esperándolo.
  resumen(): Observable<ResumenPortada[]> {
    return this.http.get<ResumenPortada[]>(`${environment.apiUrl}/portadas/resumen`)
  }

  historial(paginaId: string): Observable<EdicionPortada[]> {
    return this.http.get<EdicionPortada[]>(`${environment.apiUrl}/portadas/${paginaId}/historial`)
  }

  // JPG o PDF de una edición ya enviada. Los `*_path` del historial son rutas
  // de disco del servidor: el binario se pide con el Bearer y se abre desde un
  // object URL (ver portada-historial.ts). El Content-Type viene del backend.
  archivoDeEdicion(paginaId: string, portadaId: string, formato: 'jpg' | 'pdf'): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/portadas/${paginaId}/historial/${portadaId}/archivo`, {
      params: { formato },
      responseType: 'blob',
    })
  }

  // Notas del día candidatas a ocupar un espacio. El backend lo publicó el
  // 2026-08-04; el modal sigue tratando un 404 como "todavía no disponible"
  // en vez de romper, por si alguna instancia va atrasada.
  candidatos(paginaId: string, q?: string): Observable<CandidatoPortada[]> {
    const params = q ? new HttpParams().set('q', q) : undefined
    return this.http.get<CandidatoPortada[]>(`${environment.apiUrl}/portadas/${paginaId}/candidatos`, { params })
  }

  // Textos vigentes de UN espacio, con el presupuesto de cada campo y si lo
  // escribió la IA o el editor. Va por espacio y no dentro del tablero a
  // propósito: el tablero se usa sobre todo para reordenar y meterle los
  // textos de los 22 espacios lo volvía lento.
  textosDeSlot(paginaId: string, posicion: number): Observable<TextosDeSlot> {
    return this.http.get<TextosDeSlot>(`${environment.apiUrl}/portadas/${paginaId}/slots/${posicion}/textos`)
  }

  // Corrige a mano los textos de un espacio. El patch es PARCIAL: una clave
  // ausente deja ese campo como estaba, y una clave en `null` borra la
  // corrección y devuelve el campo a la IA. Un texto más largo que el máximo
  // del campo vuelve 400 y no se escribe nada.
  editarTextosDeSlot(
    paginaId: string,
    posicion: number,
    campos: Record<string, string | string[] | null>,
  ): Observable<TextosDeSlot> {
    return this.http.patch<TextosDeSlot>(
      `${environment.apiUrl}/portadas/${paginaId}/slots/${posicion}/textos`,
      { campos },
    )
  }
}
