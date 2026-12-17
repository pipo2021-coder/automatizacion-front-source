import { HttpErrorResponse } from '@angular/common/http'
import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { PortadasService } from '@core/services/portadas.service'
import { CampoDeSlot, TextosDeSlot } from '@/app/types'

// Un campo tal como lo edita el usuario: el valor siempre es una LISTA de
// textos, aunque el campo sea uno solo. Unificarlo acá evita duplicar el
// template y los contadores entre 'texto' y 'lista'.
type CampoEditable = {
  clave: string
  tipo: 'texto' | 'lista'
  max: number
  origen: 'automatico' | 'manual'
  valores: string[]
  // Lo que vino del backend, para saber qué cambió y mandar solo eso.
  original: string[]
  // El editor apretó "restaurar": este campo viaja como `null` y vuelve a la IA.
  restaurar: boolean
}

// Corrige a mano los textos de UN espacio de la portada.
//
// Existe porque siempre queda un resto que la IA no resuelve: se arreglaron
// tres causas distintas de texto defectuoso en una semana y todavía sobrevive
// un ~2% de frases que cierran mal, sin arreglo automático razonable.
//
// Presentacional salvo por sus propias llamadas al backend, mismo criterio que
// BuscadorCandidatos: el tablero no sabe nada de textos.
@Component({
  selector: 'app-editor-textos',
  imports: [FormsModule],
  templateUrl: './editor-textos.html',
  styles: ``,
})
export class EditorTextos implements OnInit {
  @Input({ required: true }) paginaId!: string
  @Input({ required: true }) posicion!: number
  @Output() guardado = new EventEmitter<void>()

  textos = signal<TextosDeSlot | null>(null)
  campos = signal<CampoEditable[]>([])
  loading = signal(true)
  guardando = signal(false)
  error = signal('')

  constructor(private portadas: PortadasService) {}

  ngOnInit(): void {
    this.portadas.textosDeSlot(this.paginaId, this.posicion).subscribe({
      next: (textos) => {
        this.textos.set(textos)
        this.campos.set(textos.campos.map((campo) => this.aEditable(campo)))
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(this.mensajeDeError(err))
        this.loading.set(false)
      },
    })
  }

  private aEditable(campo: CampoDeSlot): CampoEditable {
    const valores = Array.isArray(campo.valor) ? [...campo.valor] : [campo.valor]
    return {
      clave: campo.clave,
      tipo: campo.tipo,
      max: campo.max,
      origen: campo.origen,
      valores,
      original: [...valores],
      restaurar: false,
    }
  }

  // Un campo corregido a mano vuelve a la IA. No se manda en el acto: se marca
  // y viaja como `null` al guardar, junto con el resto — así el editor puede
  // deshacer antes de confirmar.
  restaurar(campo: CampoEditable): void {
    campo.restaurar = true
    this.campos.update((campos) => [...campos])
  }

  deshacerRestaurar(campo: CampoEditable): void {
    campo.restaurar = false
    this.campos.update((campos) => [...campos])
  }

  cambio(campo: CampoEditable, indice: number, valor: string): void {
    campo.valores[indice] = valor
    // Escribir encima de un campo marcado para restaurar cancela la marca:
    // el editor claramente quiere SU texto, no el de la IA.
    campo.restaurar = false
    this.campos.update((campos) => [...campos])
  }

  largo(campo: CampoEditable, indice: number): number {
    return campo.valores[indice]?.length ?? 0
  }

  // Rojo cuando se pasó del máximo: el backend lo rechaza con 400, así que es
  // mejor que se vea antes de apretar guardar.
  seExcede(campo: CampoEditable, indice: number): boolean {
    return this.largo(campo, indice) > campo.max
  }

  get hayExcesos(): boolean {
    return this.campos().some((campo) =>
      campo.valores.some((_, indice) => this.seExcede(campo, indice)),
    )
  }

  get hayCambios(): boolean {
    return this.campos().some((campo) => this.cambio_(campo))
  }

  private cambio_(campo: CampoEditable): boolean {
    if (campo.restaurar) return true
    return campo.valores.some((valor, indice) => valor !== campo.original[indice])
  }

  guardar(): void {
    const campos: Record<string, string | string[] | null> = {}
    for (const campo of this.campos()) {
      if (!this.cambio_(campo)) continue
      if (campo.restaurar) {
        campos[campo.clave] = null
        continue
      }
      campos[campo.clave] = campo.tipo === 'lista' ? [...campo.valores] : campo.valores[0]
    }
    // Nada que mandar: no se gasta un PATCH ni se marca el preview como viejo.
    if (Object.keys(campos).length === 0) {
      this.guardado.emit()
      return
    }

    this.guardando.set(true)
    this.error.set('')
    this.portadas.editarTextosDeSlot(this.paginaId, this.posicion, campos).subscribe({
      next: () => {
        this.guardando.set(false)
        this.guardado.emit()
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false)
        this.error.set(this.mensajeDeError(err))
      },
    })
  }

  // El 400 del backend trae el largo y el máximo del campo que falló; mostrarlo
  // crudo es más útil que un "error al guardar" genérico.
  private mensajeDeError(err: HttpErrorResponse): string {
    if (err.status === 404) return 'Este espacio ya no tiene una nota asignada.'
    const mensaje = err.error?.message
    if (Array.isArray(mensaje)) return mensaje.join(' · ')
    if (typeof mensaje === 'string') return mensaje
    return 'No se pudieron guardar los textos.'
  }
}
