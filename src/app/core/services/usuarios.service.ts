import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { Permiso, UsuarioPublico } from '@/app/types'
import { Observable, switchMap } from 'rxjs'

@Injectable({
  providedIn: 'root',
})
export class UsuariosService {
  constructor(private http: HttpClient) {}

  listar(): Observable<UsuarioPublico[]> {
    return this.http.get<UsuarioPublico[]>(`${environment.apiUrl}/usuarios`)
  }

  aprobar(id: string): Observable<UsuarioPublico> {
    return this.http.patch<UsuarioPublico>(`${environment.apiUrl}/usuarios/${id}/aprobar`, {})
  }

  // Reemplaza el array COMPLETO de permisos (no es incremental): mandar
  // [] deja al usuario sin acceso a ningún módulo. Admin-only; valores
  // fuera de 'prensa'/'render' dan 400.
  cambiarPermisos(id: string, permisos: Permiso[]): Observable<UsuarioPublico> {
    return this.http.patch<UsuarioPublico>(`${environment.apiUrl}/usuarios/${id}/permisos`, { permisos })
  }

  // Un usuario recién registrado nace sin permisos, así que aprobarlo a
  // secas lo deja logueándose contra un 403 en todos lados. Estas dos
  // llamadas van encadenadas para que "aprobar" signifique lo que el admin
  // espera: aprobado Y con acceso a algo.
  aprobarConPermisos(id: string, permisos: Permiso[]): Observable<UsuarioPublico> {
    return this.aprobar(id).pipe(switchMap(() => this.cambiarPermisos(id, permisos)))
  }

  cambiarEstado(id: string, activo: boolean): Observable<UsuarioPublico> {
    return this.http.patch<UsuarioPublico>(`${environment.apiUrl}/usuarios/${id}/estado`, { activo })
  }
}
