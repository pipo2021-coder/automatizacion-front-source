import { Component, Input, signal } from '@angular/core'

@Component({
  selector: 'app-pagina-avatar',
  imports: [],
  templateUrl: './pagina-avatar.html',
  styles: ``,
})
export class PaginaAvatar {
  @Input({ required: true }) fbPageId!: string
  @Input({ required: true }) nombre!: string
  @Input() size = 32

  // Facebook expone la foto de perfil de una Page pública sin necesitar
  // token en este endpoint — si el fb_page_id no es válido o el request
  // falla, caemos a un avatar con la inicial del nombre.
  imgError = signal(false)

  onImgError(): void {
    this.imgError.set(true)
  }

  get avatarUrl(): string {
    return `https://graph.facebook.com/${this.fbPageId}/picture?type=square`
  }

  get inicial(): string {
    return this.nombre?.charAt(0)?.toUpperCase() ?? '?'
  }
}
