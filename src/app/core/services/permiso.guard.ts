import { Injectable, inject } from '@angular/core'
import { ActivatedRouteSnapshot, CanActivate, Router, UrlTree } from '@angular/router'
import { PermisosService } from './permisos.service'
import { Permiso } from '@/app/types'

// Requisito de permiso de una ruta, declarado en su `data`:
//   data: { permiso: 'render' }      → solo con ese módulo habilitado
//   data: { permiso: 'cualquiera' }  → con al menos uno de los dos
export type RequisitoPermiso = Permiso | 'cualquiera'

@Injectable({
  providedIn: 'root',
})
export class PermisoGuard implements CanActivate {
  private permisos = inject(PermisosService)
  private router = inject(Router)

  canActivate(route: ActivatedRouteSnapshot): boolean | UrlTree {
    const requisito = route.data['permiso'] as RequisitoPermiso | undefined
    if (!requisito) return true

    const habilitado = requisito === 'cualquiera' ? this.permisos.tieneAlguno() : this.permisos.tiene(requisito)
    if (habilitado) return true

    // Sin ningún módulo asignado no tiene sentido un 403 seco: no es que se
    // metió donde no debía, es que todavía no le dieron acceso a nada.
    if (this.permisos.sinPermisosAsignados() || this.permisos.tokenSinPermisos()) {
      return this.router.createUrlTree(['/sin-permisos'])
    }

    return this.router.createUrlTree(['/error/403'])
  }
}
