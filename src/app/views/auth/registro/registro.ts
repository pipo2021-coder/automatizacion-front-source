import { HttpErrorResponse } from '@angular/common/http'
import { Component, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, RouterLink } from '@angular/router'
import { currentYear, META_DATA } from '@/app/constants'
import { PasswordStrengthBar } from '@/app/components/password-strength-bar/password-strength-bar'
import { GoogleSigninButton } from '@app/components/google-signin-button/google-signin-button'
import { AuthService } from '@core/services/auth.service'

@Component({
  selector: 'app-registro',
  imports: [RouterLink, FormsModule, PasswordStrengthBar, GoogleSigninButton],
  templateUrl: './registro.html',
  styles: ``,
})
export class Registro {
  currentYear = currentYear
  name = META_DATA.name
  author = META_DATA.author

  email = ''
  password = ''
  confirmarPassword = ''

  errorCliente = signal('')
  mensajeExito = signal('')
  formDeshabilitado = signal(false)
  enviando = signal(false)
  errorGoogle = signal('')

  constructor(
    private auth: AuthService,
    private router: Router
  ) {}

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
    this.auth.registro(this.email, this.password).subscribe({
      next: ({ mensaje }) => {
        this.enviando.set(false)
        this.mensajeExito.set(mensaje)
        this.formDeshabilitado.set(true)
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false)
        if (err.status === 409) {
          this.errorCliente.set('Ya existe una cuenta con este email.')
        } else {
          this.errorCliente.set('Revisa los datos ingresados e inténtalo de nuevo.')
        }
      },
    })
  }

  onGoogleCredential(idToken: string): void {
    this.errorGoogle.set('')

    this.auth.loginConGoogle(idToken).subscribe({
      next: () => this.router.navigate(['']),
      error: (err: HttpErrorResponse) => {
        this.errorGoogle.set(err.status === 403 && err.error?.message ? err.error.message : 'No se pudo iniciar sesión con Google, prueba de nuevo.')
      },
    })
  }
}
