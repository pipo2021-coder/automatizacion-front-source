import { Component, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterLink } from '@angular/router'
import { currentYear, META_DATA } from '@/app/constants'
import { AuthService } from '@core/services/auth.service'

@Component({
  selector: 'app-olvide-password',
  imports: [RouterLink, FormsModule],
  templateUrl: './olvide-password.html',
  styles: ``,
})
export class OlvidePassword {
  currentYear = currentYear
  name = META_DATA.name
  author = META_DATA.author

  email = ''
  errorCliente = signal('')
  mensajeExito = signal('')
  formDeshabilitado = signal(false)
  enviando = signal(false)

  constructor(private auth: AuthService) {}

  onSubmit(): void {
    this.errorCliente.set('')
    this.enviando.set(true)

    this.auth.olvidePassword(this.email).subscribe({
      next: ({ mensaje }) => {
        this.enviando.set(false)
        this.mensajeExito.set(mensaje)
        this.formDeshabilitado.set(true)
      },
      error: () => {
        this.enviando.set(false)
        this.errorCliente.set('Revisa el email ingresado e inténtalo de nuevo.')
      },
    })
  }
}
