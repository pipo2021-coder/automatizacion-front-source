import { aCanonico, aPantalla, escalaPara } from './escala'

// Escala deliberadamente distinta de 1 y de 0.5 (plan-editor-capas-fase-3.md,
// Task 2): a escala 1 la conversión es la identidad y a 0.5 el redondeo casi
// nunca se nota — cualquier implementación, incluso una vacía que devuelva el
// valor tal cual, pasaría esos casos. 460/1080 es una escala REAL: un lienzo
// vertical canónico (1080 de ancho) mostrado en una columna de 460px, el
// mismo par de números que usa el editor real (ver
// linea-grafica-editor.ts::ANCHO_LIENZO_PX).
const ESCALA = 460 / 1080

describe('escala.ts — conversión canónico <-> pantalla', () => {
  describe('escalaPara', () => {
    it('devuelve contenedorAncho / canvasAncho, sin redondear', () => {
      // Verificado por cuenta, no a ojo: 460/1080 no es un número "redondo"
      // (0.42592592592592593...) — si la implementación redondeara el
      // factor, este valor exacto no matchearía.
      expect(escalaPara(1080, 460)).toBe(460 / 1080)
    })

    it('no invierte los argumentos', () => {
      // canvasAncho > contenedorAncho da un factor de reducción (<1); si
      // alguien invierte los parámetros, el resultado sería >1 y este signo
      // lo delata sin ambigüedad.
      expect(escalaPara(1080, 460)).toBeLessThan(1)
    })
  })

  describe('aPantalla', () => {
    it('multiplica por la escala y redondea', () => {
      // 133 * (460/1080) = 56.6469... — si no redondeara, este toBe (que
      // exige un entero) fallaría.
      expect(aPantalla(133, ESCALA)).toBe(57)
    })

    it('redondea de verdad, no trunca', () => {
      // 152 / ESCALA... no: convertimos 152 en pantalla usa multiplicación.
      // Elegido para que la parte fraccional (0.8696) esté lejos de 0 y de
      // 1: un truncamiento (Math.floor/Math.trunc) daría 356, no 357.
      expect(aPantalla(837, ESCALA)).toBe(Math.round(837 * ESCALA))
      expect(Math.floor(837 * ESCALA)).not.toBe(aPantalla(837, ESCALA))
    })
  })

  describe('aCanonico', () => {
    it('divide por la escala y redondea', () => {
      // 152 / (460/1080) = 356.8695... — round da 357, floor daría 356:
      // este caso distingue redondeo real de truncamiento.
      expect(aCanonico(152, ESCALA)).toBe(357)
      expect(aCanonico(152, ESCALA)).not.toBe(Math.floor(152 / ESCALA))
    })

    it('es la inversa aproximada de aPantalla en la misma escala', () => {
      const canonico = 940
      const pantalla = aPantalla(canonico, ESCALA)
      // No exige igualdad exacta (dos redondeos pueden derivar hasta ±1) —
      // exige que quede cerca, no que el redondeo se cancele por casualidad.
      expect(Math.abs(aCanonico(pantalla, ESCALA) - canonico)).toBeLessThanOrEqual(1)
    })
  })

  describe('no-asociatividad del redondeo — la razón de "redondear una sola vez"', () => {
    it('demuestra que sumar dos conversiones redondeadas por separado difiere de convertir la suma', () => {
      // Verificado por cuenta (no a ojo): a ESCALA = 460/1080,
      //   aPantalla(50) + aPantalla(50) = 21 + 21 = 42
      //   aPantalla(50 + 50)            = aPantalla(100) = 43
      // Si algún llamador calculara el borde derecho de una caja
      // (x=50, w=50) sumando las conversiones de x y w por separado en vez
      // de convertir (x+w) una sola vez, el borde quedaría en el píxel
      // equivocado — el mismo bug de fondo que en la fase 1 del backend
      // (`esLienzoCompleto`, the project notes sección 6).
      const x = 50
      const w = 50

      const sumaDeConversiones = aPantalla(x, ESCALA) + aPantalla(w, ESCALA)
      const conversionDeLaSuma = aPantalla(x + w, ESCALA)

      expect(sumaDeConversiones).toBe(42)
      expect(conversionDeLaSuma).toBe(43)
      // La aserción que importa: las dos formas de calcular "el mismo" borde
      // derecho dan resultados DISTINTOS. Si `aPantalla` dejara de redondear
      // (usara el valor flotante crudo), esta desigualdad dejaría de darse
      // — la suma es asociativa sobre números reales, la no-asociatividad la
      // introduce el redondeo. Por eso esta prueba también sirve de
      // regresión sobre "aPantalla redondea".
      expect(sumaDeConversiones).not.toBe(conversionDeLaSuma)
    })

    it('lo mismo en la dirección pantalla -> canónico', () => {
      const a = 30
      const b = 47

      const sumaDeConversiones = aCanonico(a, ESCALA) + aCanonico(b, ESCALA)
      const conversionDeLaSuma = aCanonico(a + b, ESCALA)

      // Mismo cálculo verificado por cuenta: 30/ESCALA≈70.43→70,
      // 47/ESCALA≈110.35→110, suma=180; (30+47)/ESCALA=77/ESCALA≈180.78→181.
      expect(sumaDeConversiones).toBe(180)
      expect(conversionDeLaSuma).toBe(181)
      expect(sumaDeConversiones).not.toBe(conversionDeLaSuma)
    })
  })
})
