import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { Paginado, TrabajoPublicacionesResumen } from '@/app/types'
import { Observable } from 'rxjs'

@Injectable({
  providedIn: 'root',
})
export class PublicacionesService {
  constructor(private http: HttpClient) {}

  // Sin ?page el backend devuelve el array plano (contrato histórico).
  listarResumen(): Observable<TrabajoPublicacionesResumen[]> {
    return this.http.get<TrabajoPublicacionesResumen[]>(`${environment.apiUrl}/trabajos/publicaciones`)
  }

  listarResumenPaginado(page: number, limit: number): Observable<Paginado<TrabajoPublicacionesResumen>> {
    return this.http.get<Paginado<TrabajoPublicacionesResumen>>(`${environment.apiUrl}/trabajos/publicaciones`, {
      params: { page, limit },
    })
  }
}
