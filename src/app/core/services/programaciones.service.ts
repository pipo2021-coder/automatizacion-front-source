import { HttpClient, HttpParams } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { ItemProgramado } from '@/app/types'
import { Observable } from 'rxjs'

// Calendario de programadas (brief §3.5). Rango máximo 62 días. El backend
// filtra por permiso (render → Meta, prensa → notas/columnas, admin → todo):
// el front muestra lo que llega, no filtra por su cuenta.
@Injectable({ providedIn: 'root' })
export class ProgramacionesService {
  constructor(private http: HttpClient) {}

  listar(desde: string, hasta: string): Observable<ItemProgramado[]> {
    const params = new HttpParams().set('desde', desde).set('hasta', hasta)
    return this.http.get<ItemProgramado[]>(`${environment.apiUrl}/programaciones`, { params })
  }
}
