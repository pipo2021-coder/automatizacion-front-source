import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { Columnista } from '@/app/types'
import { Observable } from 'rxjs'

export type DatosColumnista = {
  nombre?: string
  cargo?: string
  bio?: string
  foto?: File
  // Solo se usa para reactivar a alguien dado de baja. El endpoint no está
  // documentado (ver docs/backend-request-columnas-opinion-frontend.md): si
  // el backend descarta el campo, el columnista vuelve sin cambios y la
  // pantalla lo detecta comparando `activo` en la respuesta.
  activo?: boolean
}

/**
 * Columnistas (brief sección 2). Transporte puro: los errores HTTP suben tal
 * cual al componente, que decide el mensaje.
 *
 * Un columnista vive una sola vez acá y se replica como término de taxonomía
 * en cada sitio WordPress al publicar. Esa replicación es automática y
 * perezosa: la UI no la dispara ni la muestra.
 */
@Injectable({
  providedIn: 'root',
})
export class ColumnistasService {
  constructor(private http: HttpClient) {}

  listar(): Observable<Columnista[]> {
    return this.http.get<Columnista[]>(`${environment.apiUrl}/columnistas`)
  }

  obtener(id: string): Observable<Columnista> {
    return this.http.get<Columnista>(`${environment.apiUrl}/columnistas/${id}`)
  }

  // 409 si el nombre colisiona con uno existente: el identificador remoto se
  // deriva del nombre, así que "José Ñuflo" y "Jose Nuflo" chocan.
  crear(datos: DatosColumnista & { nombre: string }): Observable<Columnista> {
    return this.http.post<Columnista>(`${environment.apiUrl}/columnistas`, this.formData(datos))
  }

  // Editar cualquier campo dispara la re-sincronización con todos los sitios
  // donde ese autor publicó. Pasa sola en la próxima publicación: no hay que
  // avisarle nada al usuario.
  actualizar(id: string, cambios: DatosColumnista): Observable<Columnista> {
    return this.http.patch<Columnista>(`${environment.apiUrl}/columnistas/${id}`, this.formData(cambios))
  }

  // Baja lógica (activo: false), nunca borrado real: sus artículos ya
  // publicados siguen firmados.
  darDeBaja(id: string): Observable<Columnista> {
    return this.http.delete<Columnista>(`${environment.apiUrl}/columnistas/${id}`)
  }

  // La foto se sirve con Authorization: Bearer, así que no es una URL
  // navegable — se consume como Blob + objectURL, igual que el resto de los
  // binarios de la app.
  foto(id: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/columnistas/${id}/foto`, { responseType: 'blob' })
  }

  private formData(datos: DatosColumnista): FormData {
    const form = new FormData()
    if (datos.nombre !== undefined) form.append('nombre', datos.nombre)
    if (datos.cargo !== undefined) form.append('cargo', datos.cargo)
    if (datos.bio !== undefined) form.append('bio', datos.bio)
    if (datos.foto !== undefined) form.append('foto', datos.foto)
    if (datos.activo !== undefined) form.append('activo', String(datos.activo))
    return form
  }
}
