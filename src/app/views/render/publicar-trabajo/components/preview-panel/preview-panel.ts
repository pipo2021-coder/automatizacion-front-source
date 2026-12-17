import { Component, computed, effect, input, signal } from '@angular/core'
import { Icon } from '@app/components/icon/icon'
import { PaginaAvatar } from '@app/components/pagina-avatar/pagina-avatar'
import { Destino, RenderJob } from '@/app/types'
import { hashtagsATexto } from '../../publicar-trabajo-format'

@Component({
  selector: 'app-preview-panel',
  imports: [Icon, PaginaAvatar],
  templateUrl: './preview-panel.html',
  styles: `
    .preview-panel__title {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--theme-secondary-color);
      margin-bottom: 0.75rem;
    }

    .preview-tabs__btn {
      flex: 1;
      background: var(--theme-tertiary-bg);
      border: 1px solid var(--theme-border-color);
      color: var(--theme-secondary-color);
      font-size: 0.8rem;
      padding: 0.4rem;
      border-radius: 0.375rem;
    }
    .preview-tabs__btn:disabled { opacity: 0.4; cursor: not-allowed; }
    /* Colores de marca — misma excepción que platform-row.ts */
    .preview-tabs__btn--fb { background: rgba(24, 119, 242, 0.12); color: #1877f2; border-color: #1877f2; }
    .preview-tabs__btn--ig { background: rgba(214, 36, 159, 0.12); color: #d6249f; border-color: #d6249f; }

    /* Chrome decorativo del "celular" — valores fijos a propósito, no
       hay equivalente semántico en el theme (ver spec sección 9). Adentro
       replica el visor de Reels real de Facebook (toma de referencia:
       video a pantalla completa, riel de acciones a la derecha, header +
       caption superpuestos abajo con degradé, barra de comentario fija al
       pie) — no el layout clásico de post de feed.  */
    .phone {
      width: 100%;
      max-width: 260px;
      aspect-ratio: 9 / 19.5;
      background: #0b0c10;
      border-radius: 30px;
      padding: 10px;
      box-shadow: 0 20px 40px -16px rgba(0, 0, 0, 0.4);
    }
    .phone__screen {
      width: 100%;
      height: 100%;
      background: #000;
      border-radius: 20px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      color: #fff;
    }
    /* Post normal: fondo blanco de feed, no el negro del take-over de Reels. */
    .phone__screen--post {
      background: #fff;
    }

    .phone__media {
      position: relative;
      flex: 1;
      min-height: 0;
      background: linear-gradient(160deg, #2a2f3d, #12141a);
      overflow: hidden;
    }
    .phone__media img { display: block; }
    .phone__media-empty {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: rgba(255, 255, 255, 0.5);
      font-size: 11px;
    }
    /* Degradé oscuro abajo del media, para que el header/caption blancos
       se lean encima de CUALQUIER thumbnail — misma excepción de color
       fijo que .render-preview-box::before en job-detail.ts. */
    .phone__scrim {
      position: absolute;
      inset: auto 0 0 0;
      height: 60%;
      background: linear-gradient(0deg, rgba(0, 0, 0, 0.8) 0%, rgba(0, 0, 0, 0.4) 45%, rgba(0, 0, 0, 0) 100%);
      pointer-events: none;
    }
    .phone__reel-tag {
      position: absolute;
      top: 8px;
      left: 8px;
      background: rgba(0, 0, 0, 0.55);
      color: #fff;
      font-size: 9px;
      font-weight: 700;
      padding: 3px 7px;
      border-radius: 999px;
      z-index: 2;
    }

    /* Riel de acciones (like/comentar/compartir/guardar/más), pegado al
       borde derecho — igual que el visor de Reels real. */
    .phone__actions {
      position: absolute;
      right: 6px;
      bottom: 64px;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .phone__actions app-icon {
      color: #fff;
      filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.5));
    }

    .phone__header {
      position: absolute;
      left: 10px;
      right: 44px;
      bottom: 40px;
      z-index: 2;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .phone__pagename { font-size: 11.5px; font-weight: 700; }
    .phone__globe {
      opacity: 0.85;
      flex-shrink: 0;
    }
    .phone__time { font-size: 9.5px; opacity: 0.85; }

    .phone__caption {
      position: absolute;
      left: 10px;
      right: 44px;
      bottom: 12px;
      z-index: 2;
      font-size: 10.5px;
      line-height: 1.35;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .phone__hashtags { color: #a9c6ff; }

    .phone__comment-bar {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 10px;
      background: #000;
      color: rgba(255, 255, 255, 0.5);
      font-size: 9.5px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }
    .phone__comment-icons {
      display: flex;
      align-items: center;
      gap: 8px;
      color: rgba(255, 255, 255, 0.6);
      flex-shrink: 0;
    }
    .phone__comment-gif {
      font-size: 8px;
      font-weight: 800;
      border: 1px solid currentColor;
      border-radius: 4px;
      padding: 1px 3px;
      line-height: 1;
    }

    /* Layout de post normal de INSTAGRAM (no reel): header arriba, media
       cuadrada acotada, acciones en fila debajo — Facebook tiene su
       propio layout de post más abajo (.phone__fb-*), estructuralmente
       distinto (caption ANTES del media, no después). */
    .phone__post-header {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      color: #111;
    }
    .phone__post-pagename { font-size: 11.5px; font-weight: 700; }
    .phone__post-header-right {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .phone__post-follow { color: #3797f0; font-weight: 600; font-size: 10.5px; }
    .phone__post-header-right app-icon { color: #111; opacity: 0.6; }

    .phone__post-media {
      position: relative;
      flex-shrink: 0;
      width: 100%;
      aspect-ratio: 1 / 1;
      background: linear-gradient(160deg, #2a2f3d, #12141a);
      overflow: hidden;
    }
    .phone__post-media img { display: block; }

    .phone__post-actions {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px 4px;
      color: #111;
    }
    .phone__post-actions app-icon:last-child { margin-left: auto; }

    .phone__post-caption {
      flex: 1;
      min-height: 0;
      overflow: hidden;
      padding: 0 10px 8px;
      font-size: 10.5px;
      line-height: 1.35;
      color: #111;
    }
    .phone__post-caption b { margin-right: 4px; }
    .phone__post-hashtags { color: #3b6fd1; }

    /* Layout de post normal de FACEBOOK (no reel) — toma de referencia:
       header en 2 líneas (nombre+Seguir, luego hora+globo), caption
       ANTES del media (al revés que Instagram), hashtags en línea aparte,
       media con su propio recorte, y footer de 3 botones (Me gusta/
       Comentar/Compartir). Sin contador de reacciones/comentarios: no
       existen todavía en un borrador sin publicar, mostrar un número
       inventado sería engañoso. */
    .phone__fb-header {
      flex-shrink: 0;
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 8px 10px 6px;
      color: #111;
    }
    .phone__fb-header-text { flex: 1; min-width: 0; }
    .phone__fb-name-row { display: flex; align-items: baseline; gap: 4px; font-size: 11.5px; }
    .phone__fb-pagename { font-weight: 700; }
    .phone__fb-follow { color: #1877f2; font-weight: 600; flex-shrink: 0; }
    .phone__fb-meta { font-size: 9px; color: #65676b; display: flex; align-items: center; gap: 3px; margin-top: 1px; }
    .phone__fb-header-icons { display: flex; align-items: center; gap: 8px; color: #65676b; flex-shrink: 0; }

    .phone__fb-caption {
      padding: 0 10px 4px;
      font-size: 10.5px;
      line-height: 1.35;
      color: #111;
    }
    .phone__fb-hashtags {
      padding: 0 10px 8px;
      font-size: 10.5px;
      color: #1877f2;
    }

    .phone__fb-media {
      position: relative;
      flex-shrink: 0;
      width: 100%;
      aspect-ratio: 4 / 5;
      background: linear-gradient(160deg, #2a2f3d, #12141a);
      overflow: hidden;
    }
    .phone__fb-media img { display: block; }

    .phone__fb-actions {
      flex-shrink: 0;
      display: flex;
      border-top: 1px solid #e4e6ea;
      margin-top: auto;
    }
    .phone__fb-actions button {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      border: none;
      background: transparent;
      color: #65676b;
      font-size: 9px;
      font-weight: 600;
      padding: 6px 0;
    }
  `,
})
export class PreviewPanel {
  render = input<RenderJob | null>(null)
  nombrePagina = input('')
  fbPageId = input('')
  destinos = input<Destino[]>([])
  previewUrl = input<string | null>(null)
  tipoTrabajo = input<'video' | 'imagen'>('imagen')

  pestana = signal<'facebook' | 'instagram'>('facebook')

  destinoFacebook = computed(() => this.destinos().find((d) => d.plataforma === 'facebook'))
  destinoInstagram = computed(() => this.destinos().find((d) => d.plataforma === 'instagram'))
  destinoActivo = computed(() => this.destinos().find((d) => d.plataforma === this.pestana()))
  hashtagsTexto = computed(() => hashtagsATexto(this.destinoActivo()?.hashtags ?? []))

  esReel = computed(() => this.destinoActivo()?.tipo_publicacion === 'reel')

  // Cada red usa sus propios glifos — ni Facebook ni Instagram comparten
  // el mismo set de íconos de acciones. Instagram siempre muestra
  // "repostear" como cuarto ícono (en Reel Y en post normal, según la app
  // real) — "guardar" es un ícono aparte que en el post normal va
  // separado a la derecha (ver phone__post-actions en el html) y en Reel
  // ni siquiera aparece (ese lugar lo ocupa "más"). Facebook no tiene
  // "repostear" en ninguno de los dos modos.
  iconoLike = computed(() => (this.pestana() === 'instagram' ? 'heart' : 'thumbs-up'))
  iconoCompartir = computed(() => (this.pestana() === 'instagram' ? 'send' : 'share-2'))
  iconoCuarto = computed(() => (this.pestana() === 'instagram' ? 'repeat' : 'bookmark'))

  constructor() {
    // Si al cambiar de render la pestaña activa ya no tiene destino (ej.
    // estábamos en Instagram y el nuevo render no tiene Instagram), cae a
    // la primera plataforma disponible.
    effect(() => {
      const destinos = this.destinos()
      if (destinos.length === 0) return
      const existeActual = destinos.some((d) => d.plataforma === this.pestana())
      if (!existeActual) {
        this.pestana.set(destinos[0].plataforma)
      }
    })
  }
}
