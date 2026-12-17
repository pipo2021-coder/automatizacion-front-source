import { cssRelleno } from './estilos'

describe('estilos.ts — traducción de relleno a CSS', () => {
  it('un relleno sólido sale como color plano', () => {
    expect(cssRelleno({ modo: 'solido', color: '#C1121F' })).toBe('#C1121F')
  })

  // El ángulo del modelo es el mismo que el de `linear-gradient`, así que se
  // pasa tal cual; lo que NO se puede es olvidar el `deg` — sin unidad, la
  // regla CSS entera se descarta en silencio y la forma sale transparente.
  it('un degradado sale como linear-gradient con la unidad puesta', () => {
    const css = cssRelleno({
      modo: 'degradado',
      angulo: 90,
      stops: [
        { offset: 0, color: '#000' },
        { offset: 1, color: '#FFF' },
      ],
    })
    expect(css).toBe('linear-gradient(90deg, #000 0%, #FFF 100%)')
  })
})
