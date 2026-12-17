import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { LineaGraficaResultado, Pagina } from '@/app/types'
import { Observable } from 'rxjs'

@Injectable({
  providedIn: 'root',
})
export class PaginasService {
  constructor(private http: HttpClient) {}

  getPaginas(): Observable<Pagina[]> {
    return this.http.get<Pagina[]>(`${environment.apiUrl}/paginas`)
  }

  getPaginasIncluirIncompletas(): Observable<Pagina[]> {
    return this.http.get<Pagina[]>(`${environment.apiUrl}/paginas?incluirIncompletas=true`)
  }

  subirLineaGrafica(paginaId: string, archivo: File): Observable<LineaGraficaResultado> {
    const formData = new FormData()
    formData.append('archivo', archivo)

    return this.http.post<LineaGraficaResultado>(`${environment.apiUrl}/paginas/${paginaId}/linea-grafica`, formData)
  }

  // Para el checklist de "Publicación directa" — a diferencia de getPaginas()
  // (filtra por overlay_formats, que no aplica acá), filtra por tener
  // fb_page_id o ig_business_id configurado. Accesible para 'regular' (no
  // admin-only, a diferencia de incluirIncompletas=true).
  getPaginasModoDirecto(): Observable<Pagina[]> {
    return this.http.get<Pagina[]>(`${environment.apiUrl}/paginas?modo=directo`)
  }

  // Para el selector de "Crear nota de prensa" — solo páginas con sitio
  // WordPress configurado (trae wordpress_url además de los campos ya
  // conocidos de Pagina).
  getPaginasModoWordpress(): Observable<Pagina[]> {
    return this.http.get<Pagina[]>(`${environment.apiUrl}/paginas?modo=wordpress`)
  }
}
