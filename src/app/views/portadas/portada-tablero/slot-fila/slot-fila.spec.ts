import { TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { SlotFila } from './slot-fila'
import { SlotPortada } from '@/app/types'

function slot(sobra: Partial<SlotPortada> = {}): SlotPortada {
  return {
    posicion: 3,
    origen: 'auto',
    candidato: {
      notaPrensaId: 'n1',
      titulo: 'Una nota',
      cobertura: 2,
      fecha: new Date().toISOString(),
      origenPool: 'propia',
    },
    ...sobra,
  } as SlotPortada
}

describe('SlotFila', () => {
  function crear(s: SlotPortada): SlotFila {
    const fila = new SlotFila()
    fila.slot = s
    return fila
  }

  // Los dos botones son excluyentes por diseño: un espacio automático se puede
  // bloquear, uno ya fijado se puede liberar.
  it('ofrece bloquear en un espacio automático que ya tiene nota', () => {
    const fila = crear(slot())
    expect(fila.puedeBloquear).toBe(true)
    expect(fila.puedeLiberar).toBe(false)
  })

  it('no ofrece bloquear un espacio vacío: no hay nota que clavar', () => {
    const fila = crear(slot({ candidato: null }))
    expect(fila.puedeBloquear).toBe(false)
  })

  it('no ofrece bloquear lo que ya está fijado: ahí va Liberar', () => {
    const fila = crear(slot({ origen: 'fijada_manual' }))
    expect(fila.puedeBloquear).toBe(false)
    expect(fila.puedeLiberar).toBe(true)
  })

  // Una nota marcada desde la nota ya viene bloqueada por el editor: no hace
  // falta bloquearla otra vez, y sí poder devolverla a su lugar.
  it('una marcada en la nota tampoco se bloquea de nuevo', () => {
    const fila = crear(slot({ origen: 'fijada_flag' }))
    expect(fila.puedeBloquear).toBe(false)
    expect(fila.puedeLiberar).toBe(true)
  })

  // Sin feedback visible, un PATCH lento se lee como "no pasó nada" y el
  // usuario dispara la misma acción varias veces sobre el mismo tablero.
  it('arranca sin estado de guardado', () => {
    expect(crear(slot()).guardando).toBe(false)
  })

  it('emite bloquear con la posición de la fila', () => {
    const fila = crear(slot({ posicion: 5 }))
    const emitidos: unknown[] = []
    fila.accion.subscribe((e) => emitidos.push(e))

    fila.accion.emit({ tipo: 'bloquear', posicion: fila.slot.posicion })

    expect(emitidos).toEqual([{ tipo: 'bloquear', posicion: 5 }])
  })

  // Quitar solo aparece en una nota marcada para portada: es la única que el
  // tablero no puede sacar de otra forma (liberar la replanta en el armado
  // siguiente). Para un espacio automático o una fijada manual ya están
  // Bloquear y Liberar, y el backend responde 400.
  it('ofrece quitar una nota marcada para portada', () => {
    const fila = crear(slot({ origen: 'fijada_flag' }))
    expect(fila.puedeQuitar).toBe(true)
  })

  it('no ofrece quitar una fijada manual: esa se libera', () => {
    const fila = crear(slot({ origen: 'fijada_manual' }))
    expect(fila.puedeQuitar).toBe(false)
  })

  it('no ofrece quitar un espacio automático', () => {
    const fila = crear(slot())
    expect(fila.puedeQuitar).toBe(false)
  })

  it('no ofrece quitar un espacio vacío', () => {
    const fila = crear(slot({ origen: 'fijada_flag', candidato: null }))
    expect(fila.puedeQuitar).toBe(false)
  })
})

// Regresión: "Editar textos" vivía dentro del bloque que solo se pinta en
// espacios automáticos, así que desaparecía apenas se fijaba o bloqueaba una
// nota. Se prueba sobre la plantilla porque el getter siempre estuvo bien.
describe('SlotFila (plantilla) — Editar textos', () => {
  function botones(origen: SlotPortada['origen'], candidato?: null): string[] {
    TestBed.configureTestingModule({
      imports: [SlotFila],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    const fixture = TestBed.createComponent(SlotFila)
    fixture.componentInstance.slot = slot(candidato === null ? { origen, candidato: null } : { origen })
    fixture.detectChanges()
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).map((b) => b.textContent!.trim())
  }

  for (const origen of ['auto', 'fijada_manual', 'fijada_flag'] as SlotPortada['origen'][]) {
    it(`aparece en un espacio ${origen} con nota`, () => {
      expect(botones(origen)).toContain('Editar textos')
    })
  }

  it('no aparece en un espacio vacío', () => {
    expect(botones('auto', null)).not.toContain('Editar textos')
  })
})
