import { Injectable, inject, signal } from '@angular/core'
import { AuthService } from './auth.service'
import { Permiso } from '@/app/types'

// Lee los permisos del JWT y responde las preguntas que hacen los guards,
// el menú y el layout.
//
// Hay TRES estados distintos, y confundirlos lleva a mostrarle al usuario el
// mensaje equivocado:
//
//   1. admin                → ve todo, los permisos ni se miran.
//   2. permisos: ['render'] → entra a lo que diga el array.
//   3. permisos: []         → aprobado pero sin módulos asignados: hay que
//                             mandarlo a la pantalla "sin permisos".
//   4. sin el campo         → token emitido ANTES del deploy de permisos.
//                             El backend lo trata como sin permisos (403),
//                             pero acá no es lo mismo: la solución es volver
//                             a loguearse, no pedirle permisos al admin.
@Injectable({
  providedIn: 'root',
})
export class PermisosService {
  private auth = inject(AuthService)

  // Lo prende el interceptor cuando detecta un 403 con un token sin el
  // campo `permisos` — o sea, una sesión anterior al deploy.
  readonly sesionDesactualizada = signal(false)

  esAdmin(): boolean {
    return this.auth.getUser()?.rol === 'admin'
  }

  // `undefined` = el token no trae el campo (sesión vieja). Distinto de [].
  permisos(): Permiso[] | undefined {
    return this.auth.getUser()?.permisos
  }

  tokenSinPermisos(): boolean {
    return this.auth.isAuthenticated() && this.permisos() === undefined && !this.esAdmin()
  }

  tiene(permiso: Permiso): boolean {
    if (this.esAdmin()) return true
    return (this.permisos() ?? []).includes(permiso)
  }

  // Para las pantallas que abre cualquiera de los dos módulos (dashboard,
  // páginas, hashtags).
  tieneAlguno(): boolean {
    if (this.esAdmin()) return true
    return (this.permisos() ?? []).length > 0
  }

  // Aprobado y logueado, pero sin ningún módulo habilitado. No incluye el
  // caso de sesión vieja: ese se resuelve re-logueando, no con el admin.
  sinPermisosAsignados(): boolean {
    return this.auth.isAuthenticated() && !this.esAdmin() && this.permisos()?.length === 0
  }

  marcarSesionDesactualizada(): void {
    this.sesionDesactualizada.set(true)
  }

  descartarAvisoDeSesion(): void {
    this.sesionDesactualizada.set(false)
  }
}
