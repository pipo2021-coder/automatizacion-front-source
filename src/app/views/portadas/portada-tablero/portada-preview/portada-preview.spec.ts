import { SimpleChange, SimpleChanges } from '@angular/core'
import { Observable, of } from 'rxjs'
import { PortadaPreview } from './portada-preview'

describe('PortadaPreview', () => {
  let pedidos: number
  let respuesta: Observable<Blob>
  let componente: PortadaPreview

  const blob = () => new Blob(['x'], { type: 'image/jpeg' })

  beforeEach(() => {
    pedidos = 0
    respuesta = of(blob())
    const portadas = {
      preview: () => {
        pedidos++
        return respuesta
      },
    }
    componente = new PortadaPreview(portadas as never, { open: () => {} } as never)
    componente.paginaId = 'p1'

    spyOn(URL, 'createObjectURL').and.returnValue('blob:previo')
    spyOn(URL, 'revokeObjectURL')
  })

  function cambioDeVersion(previa: number, nueva: number): SimpleChanges {
    return { version: new SimpleChange(previa, nueva, false) }
  }

  // Lo caro es armar la portada: HTML + imágenes embebidas + rasterizado en
  // jsreport. Reordenar espacios es la tarea frecuente y no necesita la
  // imagen, así que no se paga sin pedirla.
  it('no pide nada al abrir: arranca inactivo', () => {
    componente.ngOnInit()

    expect(pedidos).toBe(0)
    expect(componente.estado()).toBe('inactivo')
  })

  it('la genera recién cuando se la pide', () => {
    componente.ngOnInit()

    componente.recargar()

    expect(pedidos).toBe(1)
    expect(componente.estado()).toBe('listo')
  })

  // El caso que motivó el cambio: cada cambio de espacio disparaba un render
  // completo. Ahora solo marca la imagen como vieja.
  it('un cambio de espacio no dispara un render, solo la marca desactualizada', () => {
    componente.ngOnInit()
    componente.recargar()

    componente.ngOnChanges(cambioDeVersion(0, 1))

    expect(pedidos).toBe(1)
    expect(componente.desactualizada()).toBe(true)
  })

  it('sin ninguna vista previa pedida no hay nada que marcar como vieja', () => {
    componente.ngOnInit()

    componente.ngOnChanges(cambioDeVersion(0, 1))

    expect(componente.desactualizada()).toBe(false)
    expect(componente.estado()).toBe('inactivo')
  })

  it('actualizarla limpia el aviso de desactualizada', () => {
    componente.ngOnInit()
    componente.recargar()
    componente.ngOnChanges(cambioDeVersion(0, 1))

    componente.recargar()

    expect(componente.desactualizada()).toBe(false)
  })

  // Dos clicks seguidos dejaban al backend rasterizando dos portadas: switchMap
  // cancela del lado del cliente, pero el render ya salió y el segundo queda
  // encolado detrás del primero.
  it('no encola un segundo pedido mientras hay uno en vuelo', () => {
    let emitir: ((valor: Blob) => void) | null = null
    respuesta = new Observable<Blob>((observador) => {
      emitir = (valor: Blob) => observador.next(valor)
    })
    componente.ngOnInit()

    componente.recargar()
    componente.recargar()

    expect(pedidos).toBe(1)
    expect(componente.estado()).toBe('cargando')

    emitir!(blob())
    expect(componente.estado()).toBe('listo')
  })
})
