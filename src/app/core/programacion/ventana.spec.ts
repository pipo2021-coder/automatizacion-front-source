import { atajos, textoVentana, validarVentana } from './ventana'

const ahora = new Date('2026-09-23T14:00:00Z') // 10:00 en La Paz
const v = (inicio: string, fin: string) => ({ inicio, fin })

describe('validarVentana', () => {
  it('acepta una ventana normal', () => {
    expect(validarVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T21:00:00-04:00'), 12, false, ahora)).toBeNull()
  })
  it('rechaza inicio a menos de 2 minutos', () => {
    expect(validarVentana(v('2026-09-23T10:01:00-04:00', '2026-09-23T12:00:00-04:00'), 2, false, ahora)).toContain('2 minutos')
  })
  it('rechaza fin anterior a inicio', () => {
    expect(validarVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T17:00:00-04:00'), 2, false, ahora)).toContain('anterior')
  })
  it('rechaza fin a más de 60 días', () => {
    expect(validarVentana(v('2026-09-24T10:00:00-04:00', '2026-11-23T10:01:00-04:00'), 2, false, ahora)).toContain('60 días')
  })
  it('hora exacta con 1 destino es válida', () => {
    expect(validarVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T18:00:00-04:00'), 1, false, ahora)).toBeNull()
  })
  it('hora exacta con 2 destinos solo si se permite (2 redes de un render)', () => {
    const exacta = v('2026-09-23T18:00:00-04:00', '2026-09-23T18:00:00-04:00')
    expect(validarVentana(exacta, 2, true, ahora)).toBeNull()
    expect(validarVentana(exacta, 2, false, ahora)).toContain('Desde y Hasta distintos')
  })
  it('rechaza menos de 20 s por destino y sugiere el fin mínimo redondeado al minuto', () => {
    // 10 destinos * 20 s = 200 s → 18:03:20 → sugiere 18:04
    const msg = validarVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T18:03:00-04:00'), 10, false, ahora)
    expect(msg).toContain('18:04')
  })
  it('20 s exactos por destino pasa', () => {
    expect(validarVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T18:03:20-04:00'), 10, false, ahora)).toBeNull()
  })
})

describe('textoVentana', () => {
  it('hora exacta, un destino', () => {
    expect(textoVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T18:00:00-04:00'), 1)).toBe('Se publicará a las 18:00')
  })
  it('hora exacta, varios destinos', () => {
    expect(textoVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T18:00:00-04:00'), 2)).toBe('Se publicarán 2 destinos a las 18:00')
  })
  it('ventana con intervalo en minutos', () => {
    expect(textoVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T21:00:00-04:00'), 12)).toBe(
      'Se publicarán 12 destinos entre 18:00 y 21:00, uno cada ~15 min'
    )
  })
  it('ventana con intervalo en segundos', () => {
    expect(textoVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T18:05:00-04:00'), 10)).toContain('uno cada ~30 s')
  })
  it('ventana que cruza la medianoche muestra la fecha del fin', () => {
    expect(textoVentana(v('2026-09-23T23:00:00-04:00', '2026-09-24T01:00:00-04:00'), 4)).toContain('y jue 24 sep 01:00')
  })
  it('un destino en ventana: momento al azar', () => {
    expect(textoVentana(v('2026-09-23T18:00:00-04:00', '2026-09-23T19:00:00-04:00'), 1)).toBe(
      'Se publicará en un momento al azar entre 18:00 y 19:00'
    )
  })
})

describe('atajos', () => {
  it('a las 10:00 ofrece En 1 hora, Hoy 18–21 y Mañana 8–12', () => {
    const lista = atajos(ahora)
    expect(lista.map((a) => a.etiqueta)).toEqual(['En 1 hora', 'Hoy 18–21', 'Mañana 8–12'])
    expect(lista[0]).toEqual({ etiqueta: 'En 1 hora', fecha: '2026-09-23', desde: '11:00', hasta: '13:00' })
    expect(lista[2]).toEqual({ etiqueta: 'Mañana 8–12', fecha: '2026-09-24', desde: '08:00', hasta: '12:00' })
  })
  it('después de las 17:55 no ofrece Hoy 18–21', () => {
    const tarde = new Date('2026-09-23T21:56:00Z') // 17:56
    expect(atajos(tarde).map((a) => a.etiqueta)).toEqual(['En 1 hora', 'Mañana 8–12'])
  })
})
