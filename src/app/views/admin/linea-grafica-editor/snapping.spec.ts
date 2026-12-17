import { Caja } from './geometria'
import { ajustar } from './snapping'

const LIENZO: Caja = { x: 0, y: 0, w: 1080, h: 1920 }
const TOL = 20 // canónicas

describe('snapping.ts — pegado a bordes y centros', () => {
  it('pega el borde izquierdo al borde del lienzo', () => {
    const r = ajustar({ x: 8, y: 500, w: 200, h: 100 }, [], LIENZO, TOL)
    expect(r.caja.x).toBe(0)
    expect(r.guiasX).toContain(0)
  })

  it('pega el borde derecho al borde del lienzo sin cambiar el ancho', () => {
    // Borde derecho en 1070, a 10 del lienzo (1080): entra en tolerancia.
    const r = ajustar({ x: 870, y: 500, w: 200, h: 100 }, [], LIENZO, TOL)
    expect(r.caja.x).toBe(880)
    expect(r.caja.w).toBe(200)
  })

  it('pega el centro horizontal al centro del lienzo', () => {
    // Centro de la caja en 545, centro del lienzo en 540: entra por 5.
    const r = ajustar({ x: 445, y: 500, w: 200, h: 100 }, [], LIENZO, TOL)
    expect(r.caja.x).toBe(440)
  })

  it('pega contra el borde de una capa vecina', () => {
    const vecina: Caja = { x: 300, y: 0, w: 100, h: 100 }
    const r = ajustar({ x: 310, y: 500, w: 200, h: 100 }, [vecina], LIENZO, TOL)
    expect(r.caja.x).toBe(300)
  })

  // Sin este caso, una implementación que siempre pegue al candidato más
  // cercano IGNORANDO la tolerancia pasaría todos los tests de arriba.
  it('no pega nada fuera de la tolerancia', () => {
    const caja: Caja = { x: 400, y: 800, w: 200, h: 100 }
    const r = ajustar(caja, [], LIENZO, TOL)
    expect(r.caja).toEqual(caja)
    expect(r.guiasX).toEqual([])
    expect(r.guiasY).toEqual([])
  })

  it('ajusta los dos ejes de forma independiente', () => {
    const r = ajustar({ x: 8, y: 1910, w: 200, h: 100 }, [], LIENZO, TOL)
    expect(r.caja.x).toBe(0)
    // El borde inferior de la caja (2010) NO está cerca del lienzo (1920), pero
    // su borde superior (1910) sí: gana el candidato más cercano del eje.
    expect(r.caja.y).toBe(1920)
  })

  it('nunca cambia el tamaño, solo la posición', () => {
    const r = ajustar({ x: 8, y: 8, w: 200, h: 100 }, [], LIENZO, TOL)
    expect(r.caja.w).toBe(200)
    expect(r.caja.h).toBe(100)
  })
})
