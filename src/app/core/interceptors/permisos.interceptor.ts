import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http'
import { inject } from '@angular/core'
import { PermisosService } from '@core/services/permisos.service'
import { catchError, throwError } from 'rxjs'

// Transición post-deploy de permisos: los tokens emitidos ANTES del cambio
// no traen el campo `permisos`, y el backend los trata como sin permisos —
// 403 en todos los módulos de negocio. Desde la UI eso se ve como "la app
// dejó de funcionar", sin ninguna pista de que la solución es re-loguearse.
//
// Acá se detecta esa combinación exacta y se prende un aviso global
// (banner en el layout, ver PermisosService.sesionDesactualizada):
//
//   403  +  sesión activa  +  token SIN el campo permisos  =  token viejo
//
// La condición es deliberadamente estrecha. Un 403 con un token que SÍ
// trae permisos es un 403 legítimo (un regular tocando algo de admin, un
// recurso ajeno) y no se toca: convertir eso en "volvé a iniciar sesión"
// sería mandar al usuario a dar vueltas por nada.
export const permisosInterceptor: HttpInterceptorFn = (req, next) => {
  const permisos = inject(PermisosService)

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 403 && permisos.tokenSinPermisos()) {
        permisos.marcarSesionDesactualizada()
      }
      return throwError(() => error)
    })
  )
}
