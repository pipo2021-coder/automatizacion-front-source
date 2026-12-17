import { HttpErrorResponse } from '@angular/common/http'
import { CONFLICTO, NO_DISPONIBLE, esConflicto, mensajeErrorProgramacion } from './errores'

const err = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error })

describe('mensajeErrorProgramacion', () => {
  it('400 muestra el mensaje del backend tal cual', () => {
    expect(mensajeErrorProgramacion(err(400, { message: 'La ventana es muy chica: fin mínimo 18:04' }))).toBe(
      'La ventana es muy chica: fin mínimo 18:04'
    )
  })
  it('400 con array de mensajes los une', () => {
    expect(mensajeErrorProgramacion(err(400, { message: ['a', 'b'] }))).toBe('a, b')
  })
  it('404 → no disponible', () => expect(mensajeErrorProgramacion(err(404))).toBe(NO_DISPONIBLE))
  it('409 → conflicto', () => expect(mensajeErrorProgramacion(err(409))).toBe(CONFLICTO))
  it('otro → genérico', () => expect(mensajeErrorProgramacion(err(500))).toBe('No se pudo programar. Intenta de nuevo.'))
})

describe('esConflicto', () => {
  it('reconoce la marca', () => {
    expect(esConflicto({ conflicto: true })).toBeTrue()
    expect(esConflicto([])).toBeFalse()
    expect(esConflicto(undefined)).toBeFalse()
  })
})
