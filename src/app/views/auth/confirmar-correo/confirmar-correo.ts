import { Component, OnInit, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { currentYear, META_DATA } from '@/app/constants'
import { Icon } from '@app/components/icon/icon'
import { AuthService } from '@core/services/auth.service'

type Estado = 'cargando' | 'confirmado' | 'error'

@Component({
  selector: 'app-confirmar-correo',
  imports: [RouterLink, FormsModule, Icon],
  templateUrl: './confirmar-correo.html',
  styles: ``,
})
export class ConfirmarCorreo implements OnInit {
  currentYear = currentYear
  name = META_DATA.name
  author = META_DATA.author

  estado = signal<Estado>('cargando')

  mostrandoReenvio = signal(false)
  emailReenvio = ''
  mensajeReenvio = signal('')
  errorReenvio = signal('')
  enviandoReenvio = signal(false)

  constructor(
    private route: ActivatedRoute,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token')
    if (!token) {
      this.estado.set('error')
      return
    }

    this.auth.confirmar(token).subscribe({
      next: () => this.estado.set('confirmado'),
      error: () => this.estado.set('error'),
    })
  }

  mostrarFormReenvio(): void {
    this.mostrandoReenvio.set(true)
  }

  onReenviar(): void {
    this.enviandoReenvio.set(true)
    this.errorReenvio.set('')
    this.auth.reenviarConfirmacion(this.emailReenvio).subscribe({
      next: ({ mensaje }) => {
        this.enviandoReenvio.set(false)
        this.mensajeReenvio.set(mensaje)
      },
      // Mismo criterio que registro/olvidé-password: el backend no
      // distingue "no existe" — un fallo acá es un problema real de red,
      // no un caso de negocio distinto a cubrir con otro estado. A
      // diferencia del éxito, esto NO reemplaza el form (errorReenvio es
      // una señal aparte de mensajeReenvio) — el usuario tiene que poder
      // reintentar, no quedar atrapado con un cartel verde de "éxito"
      // sobre un fallo real.
      error: () => {
        this.enviandoReenvio.set(false)
        this.errorReenvio.set('No se pudo reenviar. Inténtalo de nuevo.')
      },
    })
  }
}
