import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { IndicadoresPortada, PortadaConfig, PortadaTemplate } from '@/app/types'
import { Observable } from 'rxjs'

// Las tres rutas de este service son admin-only en el backend
// (@Roles('admin')): templates, configs e indicadores. El AdminGuard las
// cubre del lado del cliente, pero el 403 del backend es la última defensa.
@Injectable({
  providedIn: 'root',
})
export class PortadasAdminService {
  constructor(private http: HttpClient) {}

  templates(): Observable<PortadaTemplate[]> {
    return this.http.get<PortadaTemplate[]>(`${environment.apiUrl}/portadas/templates`)
  }

  configs(): Observable<PortadaConfig[]> {
    return this.http.get<PortadaConfig[]>(`${environment.apiUrl}/portadas/configs`)
  }

  // Los dos campos son obligatorios en el backend: se mandan siempre, aunque
  // el usuario haya tocado solo uno de los dos controles de la fila.
  guardarConfig(paginaId: string, templateSlug: string, activa: boolean): Observable<PortadaConfig> {
    return this.http.put<PortadaConfig>(`${environment.apiUrl}/portadas/configs/${paginaId}`, {
      template_slug: templateSlug,
      activa,
    })
  }

  indicadores(): Observable<IndicadoresPortada> {
    return this.http.get<IndicadoresPortada>(`${environment.apiUrl}/portadas/indicadores`)
  }

  // Corre el job de indicadores AHORA, sin esperar al cron de las 05:30.
  // Devuelve los valores resultantes. Sirve para dos cosas: verificar que las
  // fuentes (BCB y Open-Meteo) responden, y recuperar el día en que el cron
  // falló — que se reconoce porque `updatedAt` quedó viejo, ya que ante un
  // fallo el job CONSERVA el valor anterior en vez de escribir vacío.
  correrJobIndicadores(): Observable<IndicadoresPortada> {
    return this.http.post<IndicadoresPortada>(`${environment.apiUrl}/portadas/indicadores/actualizar`, {})
  }

  // Los tres campos son opcionales: se manda solo lo que cambió.
  actualizarIndicadores(cambios: Partial<IndicadoresPortada>): Observable<IndicadoresPortada> {
    return this.http.patch<IndicadoresPortada>(`${environment.apiUrl}/portadas/indicadores`, cambios)
  }
}
