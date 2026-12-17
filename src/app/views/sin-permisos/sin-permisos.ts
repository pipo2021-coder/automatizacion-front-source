import { Component, inject } from '@angular/core'
import { Icon } from '@app/components/icon/icon'
import { AuthService } from '@core/services/auth.service'
import { PermisosService } from '@core/services/permisos.service'

// Estado terminal de un usuario aprobado al que todavía no le asignaron
// ningún módulo. Sin esta pantalla, el usuario entraba a un shell con el
// menú vacío y sin ninguna explicación.
//
// Cubre además la sesión anterior al deploy de permisos (token sin el
// campo): ahí el problema no es el admin, es el token — y la salida es
// volver a iniciar sesión.
@Component({
  selector: 'app-sin-permisos',
  imports: [Icon],
  templateUrl: './sin-permisos.html',
  styles: ``,
})
export class SinPermisos {
  private auth = inject(AuthService)
  private permisosService = inject(PermisosService)

  email = this.auth.getUser()?.email ?? ''

  sesionVieja = this.permisosService.tokenSinPermisos()

  cerrarSesion(): void {
    this.auth.logout()
  }
}
