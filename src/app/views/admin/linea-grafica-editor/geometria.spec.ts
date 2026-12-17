import { Caja, MINIMO_CANONICO, redimensionar } from './geometria'

// Misma escala real que escala.spec.ts, y por el mismo motivo: a escala 1 la
// conversión es la identidad y a 0.5 el redondeo casi no se nota — una
// implementación rota pasaría. 460/1080 es el par que usa el editor real.
const ESCALA = 460 / 1080
const CAJA: Caja = { x: 200, y: 700, w: 300, h: 200 }

describe('geometria.ts — redimensión por tirador', () => {
  it('el tirador este cambia solo el ancho', () => {
    // 40 px de pantalla / (460/1080) = 93.91... -> 94 canónicas.
    const r = redimensionar(CAJA, 'e', 40, 0, ESCALA, false)
    expect(r).toEqual({ x: 200, y: 700, w: 394, h: 200 })
  })

  it('el tirador sur cambia solo el alto', () => {
    const r = redimensionar(CAJA, 's', 0, 40, ESCALA, false)
    expect(r).toEqual({ x: 200, y: 700, w: 300, h: 294 })
  })

  // El caso que más se rompe: los tiradores oeste y norte mueven Y achican al
  // mismo tiempo. Si alguien implementa solo el tamaño, la caja "crece hacia
  // la derecha" mientras el usuario arrastra hacia la izquierda.
  it('el tirador oeste mueve x y compensa el ancho', () => {
    const r = redimensionar(CAJA, 'o', 40, 0, ESCALA, false)
    expect(r).toEqual({ x: 294, y: 700, w: 206, h: 200 })
  })

  it('el tirador norte mueve y y compensa el alto', () => {
    const r = redimensionar(CAJA, 'n', 0, -40, ESCALA, false)
    expect(r).toEqual({ x: 200, y: 606, w: 300, h: 294 })
  })

  it('una esquina toca los dos ejes a la vez', () => {
    const r = redimensionar(CAJA, 'se', 40, 40, ESCALA, false)
    expect(r).toEqual({ x: 200, y: 700, w: 394, h: 294 })
  })

  // El borde derecho tiene que quedar donde el usuario lo soltó: x + w. Si la
  // implementación convirtiera x y w por separado desde píxeles de pantalla ya
  // redondeados, este total se correría un píxel. Es el bug que escala.ts
  // documenta, aplicado a la redimensión.
  it('el borde opuesto no se mueve al arrastrar el oeste', () => {
    const r = redimensionar(CAJA, 'o', 40, 0, ESCALA, false)
    expect(r.x + r.w).toBe(CAJA.x + CAJA.w)
  })

  it('el borde opuesto no se mueve al arrastrar el norte', () => {
    const r = redimensionar(CAJA, 'n', 0, -40, ESCALA, false)
    expect(r.y + r.h).toBe(CAJA.y + CAJA.h)
  })

  it('nunca baja del mínimo canónico', () => {
    // Un arrastre absurdo hacia adentro: 5000 px de pantalla.
    const r = redimensionar(CAJA, 'e', -5000, 0, ESCALA, false)
    expect(r.w).toBe(MINIMO_CANONICO)
  })

  it('con proporción, el alto sigue al ancho manteniendo la relación', () => {
    // CAJA es 300x200, relación 1.5. Ancho 394 -> alto 394/1.5 = 262.67 -> 263.
    const r = redimensionar(CAJA, 'se', 40, 0, ESCALA, true)
    expect(r.w).toBe(394)
    expect(r.h).toBe(263)
  })

  it('sin desplazamiento devuelve la caja intacta', () => {
    expect(redimensionar(CAJA, 'se', 0, 0, ESCALA, false)).toEqual(CAJA)
  })
})
