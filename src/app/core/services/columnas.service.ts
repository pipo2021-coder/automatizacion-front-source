import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { Columna, ColumnaResumen, DestinoColumna, ResultadoEliminarColumna } from '@/app/types'
import { Observable } from 'rxjs'
import { Ventana } from '@/app/core/programacion/ventana'

export type DatosColumnaNueva = {
  columnista_id: string
  titulo: string
  cuerpo_html: string
  paginas_ids: string[]
  extracto?: string
}

// `paginas_ids` no está: el PATCH no lo acepta (los medios de una columna no
// se cambian después de crearla).
export type CambiosColumna = {
  columnista_id?: string
  titulo?: string
  cuerpo_html?: string
  extracto?: string
}

/**
 * Columnas de opinión (brief sección 3). Transporte puro, JSON — a
 * diferencia de notas de prensa, que va en multipart por las imágenes: una
 * columna no tiene imagen propia (la destacada es la foto del columnista).
 */
@Injectable({
  providedIn: 'root',
})
export class ColumnasService {
  constructor(private http: HttpClient) {}

  // Sin `page`, el backend devuelve el array plano. La paginación de este
  // listado es client-side (core/paginacion.ts), igual que la de notas de
  // prensa.
  listar(): Observable<ColumnaResumen[]> {
    return this.http.get<ColumnaResumen[]>(`${environment.apiUrl}/columnas`)
  }

  obtener(id: string): Observable<{ columna: Columna; destinos: DestinoColumna[] }> {
    return this.http.get<{ columna: Columna; destinos: DestinoColumna[] }>(`${environment.apiUrl}/columnas/${id}`)
  }

  // Solo son elegibles las páginas con sitio WordPress configurado; si va una
  // que no lo tiene, el error del backend nombra cuáles.
  // Programación opcional (brief §3.4): ventana → programar_inicio/programar_fin.
  crear(datos: DatosColumnaNueva, ventana?: Ventana): Observable<Columna> {
    const body = ventana ? { ...datos, programar_inicio: ventana.inicio, programar_fin: ventana.fin } : datos
    return this.http.post<Columna>(`${environment.apiUrl}/columnas`, body)
  }

  // 409 mientras algún destino esté en 'publicando'. Guardar re-publica los
  // destinos que ya estaban 'publicado'.
  actualizar(id: string, cambios: CambiosColumna): Observable<Columna> {
    return this.http.patch<Columna>(`${environment.apiUrl}/columnas/${id}`, cambios)
  }

  // Puede quedar a medias a propósito: si algún borrado remoto falla, la
  // columna y los destinos fallidos sobreviven y `columnaEliminada` viene en
  // false. Repetir el DELETE reintenta solo lo que quedó.
  eliminar(id: string): Observable<ResultadoEliminarColumna> {
    return this.http.delete<ResultadoEliminarColumna>(`${environment.apiUrl}/columnas/${id}`)
  }

  // Solo acepta un destino en 'error' o 'despublicado'.
  reintentar(columnaId: string, destinoId: string): Observable<DestinoColumna> {
    return this.http.post<DestinoColumna>(`${environment.apiUrl}/columnas/${columnaId}/destinos/${destinoId}/reintentar`, {})
  }

  // Borra el post real en WordPress primero. Si eso falla, el destino queda
  // intacto y la operación se puede repetir: nunca queda un estado local que
  // diga "despublicado" con el post todavía vivo.
  despublicar(columnaId: string, destinoId: string): Observable<DestinoColumna> {
    return this.http.delete<DestinoColumna>(`${environment.apiUrl}/columnas/${columnaId}/destinos/${destinoId}`)
  }

  programar(id: string, ventana: Ventana): Observable<DestinoColumna[]> {
    return this.http.post<DestinoColumna[]>(`${environment.apiUrl}/columnas/${id}/programar`, ventana)
  }

  cancelarProgramacion(id: string): Observable<DestinoColumna[]> {
    return this.http.delete<DestinoColumna[]>(`${environment.apiUrl}/columnas/${id}/programacion`)
  }

  publicarAhora(columnaId: string, destinoId: string): Observable<DestinoColumna> {
    return this.http.post<DestinoColumna>(`${environment.apiUrl}/columnas/${columnaId}/destinos/${destinoId}/publicar-ahora`, {})
  }
}
