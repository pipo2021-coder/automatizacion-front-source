import { iniciales } from './iniciales'

describe('iniciales', () => {
  it('toma la primera letra del nombre y la del apellido', () => {
    expect(iniciales('Ana Pérez')).toBe('AP')
  })

  it('con más de dos palabras usa la primera y la última', () => {
    expect(iniciales('Ana María Pérez Gómez')).toBe('AG')
  })

  it('con una sola palabra usa su primera letra', () => {
    expect(iniciales('Madonna')).toBe('M')
  })

  it('ignora los espacios de más', () => {
    expect(iniciales('  Ana   Pérez  ')).toBe('AP')
  })

  it('con nombre vacío devuelve un guion', () => {
    expect(iniciales('')).toBe('—')
    expect(iniciales('   ')).toBe('—')
  })
})
