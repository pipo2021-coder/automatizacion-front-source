import {
  aIsoLaPaz, claveDiaLaPaz, diaDeSemana, fechaDeClave, fechaLaPaz, horaLaPaz, hoyLaPaz,
  redondearArriba5, sumarDias, sumarMinutosHora, tiempoRestante,
} from './zona-horaria'

describe('zona-horaria (America/La_Paz, UTC-4 fijo)', () => {
  it('aIsoLaPaz arma ISO con offset -04:00', () => {
    expect(aIsoLaPaz('2026-09-23', '18:00')).toBe('2026-09-23T18:00:00-04:00')
  })

  it('aIsoLaPaz y Date.parse coinciden con UTC+4h', () => {
    expect(new Date(aIsoLaPaz('2026-09-23', '22:30')).toISOString()).toBe('2026-09-24T02:30:00.000Z')
  })

  it('horaLaPaz convierte un UTC a hora de La Paz', () => {
    expect(horaLaPaz('2026-09-23T23:42:00Z')).toBe('19:42')
  })

  it('claveDiaLaPaz usa el día de La Paz, no el UTC', () => {
    // 02:30 UTC del 24 = 22:30 del 23 en La Paz
    expect(claveDiaLaPaz('2026-09-24T02:30:00Z')).toBe('2026-09-23')
  })

  it('hoyLaPaz depende de "ahora"', () => {
    expect(hoyLaPaz(new Date('2026-09-24T03:59:00Z'))).toBe('2026-09-23')
    expect(hoyLaPaz(new Date('2026-09-24T04:00:00Z'))).toBe('2026-09-24')
  })

  it('fechaLaPaz da día y mes cortos en español', () => {
    expect(fechaLaPaz('2026-09-23T18:00:00Z')).toBe('mié 23 sep')
  })

  it('fechaDeClave formatea una clave YYYY-MM-DD igual que fechaLaPaz, sin cruzar de día', () => {
    expect(fechaDeClave('2026-09-23')).toBe('mié 23 sep')
    // Fin de año y de mes: si anclara a medianoche en vez de mediodía, un
    // offset negativo podría correr la clave al día anterior.
    expect(fechaDeClave('2026-12-31')).toBe('jue 31 dic')
  })

  it('sumarDias cruza meses y años', () => {
    expect(sumarDias('2026-09-30', 1)).toBe('2026-10-01')
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('diaDeSemana: 2026-09-21 es lunes', () => {
    expect(diaDeSemana('2026-09-21')).toBe(1)
    expect(diaDeSemana('2026-09-27')).toBe(0)
  })

  it('sumarMinutosHora da la vuelta a las 24', () => {
    expect(sumarMinutosHora('22:30', 120)).toBe('00:30')
    expect(sumarMinutosHora('08:00', 45)).toBe('08:45')
  })

  it('redondearArriba5 sube al próximo múltiplo de 5 min', () => {
    const base = Date.parse('2026-09-23T18:01:10Z')
    expect(new Date(redondearArriba5(base)).toISOString()).toBe('2026-09-23T18:05:00.000Z')
    const exacto = Date.parse('2026-09-23T18:05:00Z')
    expect(redondearArriba5(exacto)).toBe(exacto)
  })

  describe('tiempoRestante', () => {
    const ahora = new Date('2026-09-23T18:00:00Z')
    it('null si ya pasó', () => expect(tiempoRestante('2026-09-23T17:59:00Z', ahora)).toBeNull())
    it('minutos', () => expect(tiempoRestante('2026-09-23T18:05:00Z', ahora)).toBe('en 5 min'))
    it('menos de un minuto', () => expect(tiempoRestante('2026-09-23T18:00:20Z', ahora)).toBe('en menos de 1 min'))
    it('horas y minutos', () => expect(tiempoRestante('2026-09-23T20:15:00Z', ahora)).toBe('en 2 h 15 min'))
    it('horas exactas', () => expect(tiempoRestante('2026-09-23T21:00:00Z', ahora)).toBe('en 3 h'))
    it('días', () => expect(tiempoRestante('2026-09-26T18:00:00Z', ahora)).toBe('en 3 días'))
    it('un día', () => expect(tiempoRestante('2026-09-24T19:00:00Z', ahora)).toBe('en 1 día'))
  })
})
