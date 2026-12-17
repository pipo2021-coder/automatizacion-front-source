import { Component, OnInit, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { currentYear, META_DATA } from '@/app/constants'
import { Icon } from '@app/components/icon/icon'
import { PasswordStrengthBar } from '@/app/components/password-strength-bar/password-strength-bar'
import { AuthService } from '@core/services/auth.service'

type Estado = 'form' | 'listo' | 'error'

@Component({
  selector: 'app-restablecer-password',
  imports: [RouterLink, FormsModule, Icon, PasswordStrengthBar],
  templateUrl: './restablecer-password.html',
  styles: ``,
})
export class RestablecerPassword implements OnInit {
  currentYear = currentYear
  name = META_DATA.name
  author = META_DATA.author

  estado = signal<Estado>('form')
  private token = ''

  password = ''
  confirmarPassword = ''
  errorCliente = signal('')
  enviando = signal(false)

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
    this.token = token
  }

  onSubmit(): void {
    this.errorCliente.set('')

    if (this.password.length < 8) {
      this.errorCliente.set('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (this.password !== this.confirmarPassword) {
      this.errorCliente.set('Las contraseñas no coinciden.')
      return
    }

    this.enviando.set(true)
    this.auth.restablecerPassword(this.token, this.password).subscribe({
      next: () => {
        this.enviando.set(false)
        this.estado.set('listo')
      },
      error: () => {
        this.enviando.set(false)
        this.estado.set('error')
      },
    })
  }
}
