import { of } from 'rxjs'
import { PortadasService } from '@core/services/portadas.service'
import { CampoDeSlot, TextosDeSlot } from '@/app/types'
import { EditorTextos } from './editor-textos'

function textos(campos: CampoDeSlot[]): TextosDeSlot {
  return { posicion: 3, zona: 'central', nota_prensa_id: 'n1', titulo_nota: 'Una nota', campos }
}

const TITULO: CampoDeSlot = {
  clave: 'titulo',
  tipo: 'texto',
  valor: 'Titular de la IA',
  min: 10,
  max: 20,
  origen: 'automatico',
}

const CUERPO: CampoDeSlot = {
  clave: 'cuerpo',
  tipo: 'lista',
  valor: ['parrafo uno', 'parrafo dos'],
  cantidad: 2,
  min: 5,
  max: 40,
  origen: 'automatico',
}

describe('EditorTextos', () => {
  let editado: { posicion: number; campos: Record<string, string | string[] | null> } | null

  function crear(campos: CampoDeSlot[]): EditorTextos {
    editado = null
    const servicio = {
      textosDeSlot: () => of(textos(campos)),
      editarTextosDeSlot: (_p: string, posicion: number, campos: Record<string, string | string[] | null>) => {
        editado = { posicion, campos }
        return of(textos([]))
      },
    } as unknown as PortadasService

    const editor = new EditorTextos(servicio)
    editor.paginaId = 'p1'
    editor.posicion = 3
    editor.ngOnInit()
    return editor
  }

  // El patch es parcial: mandar lo que no se tocó arriesga pisar con el mismo
  // texto un campo que la IA ya reescribió.
  it('manda SOLO los campos que cambiaron', () => {
    const editor = crear([TITULO, CUERPO])
    editor.cambio(editor.campos()[0], 0, 'Titular a mano')

    editor.guardar()

    expect(editado!.campos).toEqual({ titulo: 'Titular a mano' })
  })

  it('sin cambios no llama al backend', () => {
    const editor = crear([TITULO])

    editor.guardar()

    expect(editado).toBeNull()
  })

  // `null` es la única forma que tiene el backend de devolver un campo a la IA.
  it('restaurar un campo lo manda como null', () => {
    const editor = crear([{ ...TITULO, origen: 'manual', valor: 'Escrito a mano' }])

    editor.restaurar(editor.campos()[0])
    editor.guardar()

    expect(editado!.campos).toEqual({ titulo: null })
  })

  it('escribir encima de un campo marcado para restaurar cancela la marca', () => {
    const editor = crear([{ ...TITULO, origen: 'manual', valor: 'Escrito a mano' }])
    const campo = editor.campos()[0]

    editor.restaurar(campo)
    editor.cambio(campo, 0, 'Otra cosa')
    editor.guardar()

    expect(editado!.campos).toEqual({ titulo: 'Otra cosa' })
  })

  it('deshacer restaurar deja el campo como estaba y no manda nada', () => {
    const editor = crear([{ ...TITULO, origen: 'manual', valor: 'Escrito a mano' }])
    const campo = editor.campos()[0]

    editor.restaurar(campo)
    editor.deshacerRestaurar(campo)
    editor.guardar()

    expect(editado).toBeNull()
  })

  // Un campo de tipo lista tiene que viajar como array aunque adentro se edite
  // párrafo por párrafo; si se aplana a string el backend responde 400.
  it('un campo de lista viaja como array con todos sus párrafos', () => {
    const editor = crear([CUERPO])
    editor.cambio(editor.campos()[0], 1, 'parrafo dos corregido')

    editor.guardar()

    expect(editado!.campos).toEqual({ cuerpo: ['parrafo uno', 'parrafo dos corregido'] })
  })

  it('marca el exceso del máximo antes de que el backend lo rechace', () => {
    const editor = crear([TITULO])
    const campo = editor.campos()[0]

    expect(editor.seExcede(campo, 0)).toBe(false)
    editor.cambio(campo, 0, 'a'.repeat(21))
    expect(editor.seExcede(campo, 0)).toBe(true)
    expect(editor.hayExcesos).toBe(true)
  })
})
