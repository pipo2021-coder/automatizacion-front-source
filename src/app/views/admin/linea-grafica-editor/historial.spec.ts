import {
  TOPE_HISTORIAL,
  crear,
  deshacer,
  empujar,
  puedeDeshacer,
  puedeRehacer,
  rehacer,
} from './historial'

describe('historial.ts — deshacer / rehacer', () => {
  it('arranca sin nada que deshacer ni rehacer', () => {
    const h = crear('a')
    expect(puedeDeshacer(h)).toBe(false)
    expect(puedeRehacer(h)).toBe(false)
    expect(h.presente).toBe('a')
  })

  it('deshace hasta el estado anterior y rehace de vuelta', () => {
    let h = empujar(empujar(crear('a'), 'b'), 'c')
    h = deshacer(h)
    expect(h.presente).toBe('b')
    h = deshacer(h)
    expect(h.presente).toBe('a')
    expect(puedeDeshacer(h)).toBe(false)
    h = rehacer(h)
    expect(h.presente).toBe('b')
  })

  // La regla que más se rompe al implementar esto: después de deshacer, un
  // cambio NUEVO tiene que matar la rama de rehacer. Sin esto, rehacer
  // resucita un estado que ya no está en la línea de tiempo del usuario.
  it('un cambio nuevo después de deshacer descarta el futuro', () => {
    let h = empujar(empujar(crear('a'), 'b'), 'c')
    h = deshacer(h)
    expect(puedeRehacer(h)).toBe(true)
    h = empujar(h, 'd')
    expect(puedeRehacer(h)).toBe(false)
    expect(h.presente).toBe('d')
    h = deshacer(h)
    expect(h.presente).toBe('b')
  })

  // Se prueba con un tope chico inyectado: probarlo con 50 exigiría 51
  // empujes y el test tardaría más de lo que aporta. El tope real se afirma
  // por separado, abajo.
  it('descarta el estado más viejo al pasarse del tope', () => {
    let h = crear(0)
    for (let i = 1; i <= 5; i++) h = empujar(h, i, 3)
    expect(h.pasado.length).toBe(3)
    // Con tope 3 y 5 empujes, lo más viejo recuperable es 2, no 0.
    expect(h.pasado[0]).toBe(2)
  })

  it('el tope por defecto es 50', () => {
    expect(TOPE_HISTORIAL).toBe(50)
  })

  it('deshacer sin pasado devuelve el mismo historial', () => {
    const h = crear('a')
    expect(deshacer(h)).toEqual(h)
  })

  it('rehacer sin futuro devuelve el mismo historial', () => {
    const h = empujar(crear('a'), 'b')
    expect(rehacer(h)).toEqual(h)
  })
})
