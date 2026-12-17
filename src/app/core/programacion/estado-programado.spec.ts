import { detalleProgramado } from './estado-programado'

describe('detalleProgramado', () => {
  const ahora = new Date('2026-09-23T14:00:00Z') // 10:00 La Paz
  it('hoy: hora + cuenta regresiva', () => {
    expect(detalleProgramado('2026-09-23T16:15:00Z', ahora)).toBe('12:15 · en 2 h 15 min')
  })
  it('otro día: fecha + hora', () => {
    expect(detalleProgramado('2026-09-24T23:42:00Z', ahora)).toBe('jue 24 sep 19:42')
  })
  it('hoy pero ya pasada: solo la hora', () => {
    expect(detalleProgramado('2026-09-23T13:00:00Z', ahora)).toBe('09:00')
  })
  it('sin fecha: vacío', () => expect(detalleProgramado(undefined, ahora)).toBe(''))
})
