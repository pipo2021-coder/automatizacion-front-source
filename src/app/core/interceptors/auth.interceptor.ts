import { HttpInterceptorFn } from '@angular/common/http'
import { inject } from '@angular/core'
import { AuthService } from '@core/services/auth.service'

// Ninguna ruta de /auth/* (login + los 5 flujos de registro/recuperación + google)
// lleva Authorization — son parte del flujo de autenticación en sí, no
// requests autenticados. Si el usuario tiene un token viejo en
// localStorage (otra pestaña con sesión activa, token vencido sin
// limpiar), no debe pegárselo a estas rutas igual.
const RUTAS_SIN_AUTH = [
  '/auth/login',
  '/auth/registro',
  '/auth/confirmar',
  '/auth/reenviar-confirmacion',
  '/auth/olvide-password',
  '/auth/restablecer-password',
  '/auth/google',
]

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (RUTAS_SIN_AUTH.some((ruta) => req.url.includes(ruta))) {
    return next(req)
  }

  const token = inject(AuthService).getToken()
  if (!token) {
    return next(req)
  }

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))
}
