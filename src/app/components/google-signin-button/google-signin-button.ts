import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, output } from '@angular/core'
import { Subscription } from 'rxjs'
import { GoogleAuthService } from '@core/services/google-auth.service'

@Component({
  selector: 'app-google-signin-button',
  imports: [],
  templateUrl: './google-signin-button.html',
  styles: ``,
})
export class GoogleSigninButton implements AfterViewInit, OnDestroy {
  @ViewChild('contenedor', { static: true }) contenedor!: ElementRef<HTMLElement>

  credential = output<string>()

  private sub?: Subscription
  private resizeObserver?: ResizeObserver

  constructor(private googleAuth: GoogleAuthService) {}

  ngAfterViewInit(): void {
    const elemento = this.contenedor.nativeElement
    this.sub = this.googleAuth.renderButton(elemento).subscribe((idToken) => this.credential.emit(idToken))

    this.resizeObserver = new ResizeObserver(() => this.googleAuth.actualizarAncho(elemento))
    this.resizeObserver.observe(elemento)
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe()
    this.resizeObserver?.disconnect()
  }
}
