import { Component, EventEmitter, Input, Output } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { QuillEditorComponent } from 'ngx-quill'
import Quill from 'quill'
import { limpiarHtmlPegado, normalizarEspaciosHtml } from './html-permitido'

// Solo lo que sobrevive del lado del backend. La toolbar es el contrato
// visible de la lista blanca: si un botón no está acá, el formato no existe
// para el usuario.
const TOOLBAR = [['bold', 'italic'], [{ header: 2 }, { header: 3 }], [{ list: 'bullet' }, { list: 'ordered' }], ['blockquote', 'link']]

// Declarados explícitamente: es lo que impide que un formato entre al modelo
// aunque llegue por otra vía que no sea la toolbar.
const FORMATOS = ['bold', 'italic', 'header', 'list', 'blockquote', 'link']

// El backend solo conserva href http/https. Quill por defecto acepta además
// mailto:, tel: y sms:, que sobrevivirían al editor y el servidor
// descartaría en silencio — justo el efecto que este componente evita.
const Link = Quill.import('formats/link') as { PROTOCOL_WHITELIST: string[] }
Link.PROTOCOL_WHITELIST = ['http', 'https']

/**
 * Editor del cuerpo de una columna. Quill (tema snow) con la toolbar
 * reducida a la lista blanca del backend y el pegado filtrado por
 * limpiarHtmlPegado().
 *
 * Quill emite <p>, <h2>, <h3>, <strong>, <em>, <ul>/<ol>/<li>,
 * <blockquote>, <a> y <br>, que es exactamente lo que el servidor conserva.
 */
@Component({
  selector: 'app-editor-columna',
  imports: [QuillEditorComponent, FormsModule],
  template: `
    <quill-editor
      [ngModel]="value"
      (ngModelChange)="alCambiar($event)"
      (onEditorCreated)="alCrearEditor($event)"
      [modules]="modulos"
      [formats]="formatos"
      [readOnly]="deshabilitado"
      [placeholder]="placeholder"
      [styles]="{ minHeight: '320px' }"
      theme="snow"
      class="d-block"
    ></quill-editor>
  `,
  styles: ``,
})
export class EditorColumna {
  @Input() value = ''
  @Input() placeholder = 'Escribe la columna…'
  // Se usa al editar una columna que está publicándose: el backend responde
  // 409 a cualquier cambio, así que dejar escribir sería perderle el trabajo
  // al usuario.
  @Input() deshabilitado = false
  @Output() valueChange = new EventEmitter<string>()

  readonly formatos = FORMATOS
  readonly modulos = { toolbar: TOOLBAR }

  /**
   * Los espacios duros se normalizan también acá, no solo al pegar: una
   * columna vieja abierta para editar ya los trae en su cuerpo guardado, y
   * sin esto volvería a guardarse rota. Es la última barrera antes de que el
   * texto salga a los sitios.
   */
  alCambiar(html: string | null): void {
    this.valueChange.emit(normalizarEspaciosHtml(html ?? ''))
  }

  /**
   * El pegado es la única vía por la que entra HTML que la toolbar no ofrece.
   * Se filtra ANTES de insertarlo, en fase de captura (antes del handler
   * propio de Quill), para que nadie vea aparecer contenido que después
   * desaparece al guardar.
   *
   * El pegado de texto plano no se toca: no hay etiquetas que limpiar.
   */
  alCrearEditor(quill: Quill): void {
    quill.root.addEventListener(
      'paste',
      (evento: ClipboardEvent) => {
        const html = evento.clipboardData?.getData('text/html')
        if (!html) return

        evento.preventDefault()
        // Immediate: si el evento llega al propio `quill.root` como target,
        // stopPropagation no alcanza — el handler de Quill está registrado en
        // ese mismo nodo y correría igual, pegando sin filtrar.
        evento.stopImmediatePropagation()

        const Delta = Quill.import('delta') as typeof import('quill-delta').default
        const seleccion = quill.getSelection(true)
        const contenido = quill.clipboard.convert({ html: limpiarHtmlPegado(html) })

        quill.updateContents(new Delta().retain(seleccion.index).delete(seleccion.length).concat(contenido), 'user')
        quill.setSelection(seleccion.index + contenido.length(), 0, 'silent')
      },
      true
    )
  }
}
