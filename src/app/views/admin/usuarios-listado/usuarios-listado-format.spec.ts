import { estadoUsuario, ESTADO_USUARIO_CLASE, ESTADO_USUARIO_LABEL } from './usuarios-listado-format'

describe('estadoUsuario', () => {
  it('!email_confirmado → esperando-correo, sin importar aprobado/activo', () => {
    expect(estadoUsuario({ email_confirmado: false, aprobado: false, activo: true })).toBe('esperando-correo')
    expect(estadoUsuario({ email_confirmado: false, aprobado: true, activo: true })).toBe('esperando-correo')
  })

  it('email_confirmado && !aprobado && activo → pendiente', () => {
    expect(estadoUsuario({ email_confirmado: true, aprobado: false, activo: true })).toBe('pendiente')
  })

  it('email_confirmado && !aprobado && !activo → rechazado', () => {
    expect(estadoUsuario({ email_confirmado: true, aprobado: false, activo: false })).toBe('rechazado')
  })

  it('aprobado && activo → activo', () => {
    expect(estadoUsuario({ email_confirmado: true, aprobado: true, activo: true })).toBe('activo')
  })

  it('aprobado && !activo → desactivado', () => {
    expect(estadoUsuario({ email_confirmado: true, aprobado: true, activo: false })).toBe('desactivado')
  })

  it('ESTADO_USUARIO_LABEL y ESTADO_USUARIO_CLASE cubren los 5 estados', () => {
    const estados = ['esperando-correo', 'pendiente', 'rechazado', 'activo', 'desactivado'] as const
    for (const estado of estados) {
      expect(ESTADO_USUARIO_LABEL[estado]).toBeTruthy()
      expect(ESTADO_USUARIO_CLASE[estado]).toBeTruthy()
    }
  })
})
