import { TestBed } from '@angular/core/testing'
import { AuthUser } from '@/app/types'
import { AuthService } from './auth.service'
import { PermisosService } from './permisos.service'

describe('PermisosService', () => {
  function crear(user: AuthUser | null, autenticado = true): PermisosService {
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { getUser: () => user, isAuthenticated: () => autenticado } }],
    })
    return TestBed.inject(PermisosService)
  }

  const usuario = (overrides: Partial<AuthUser> = {}): AuthUser => ({
    sub: 'u1',
    email: 'alguien@ejemplo.com',
    rol: 'regular',
    ...overrides,
  })

  describe('admin', () => {
    it('tiene todo sin mirar el array de permisos', () => {
      const permisos = crear(usuario({ rol: 'admin', permisos: [] }))

      expect(permisos.esAdmin()).toBeTrue()
      expect(permisos.tiene('render')).toBeTrue()
      expect(permisos.tiene('prensa')).toBeTrue()
      expect(permisos.tieneAlguno()).toBeTrue()
    })

    it('no cuenta como "sin permisos" ni como sesión vieja', () => {
      const permisos = crear(usuario({ rol: 'admin' }))

      expect(permisos.sinPermisosAsignados()).toBeFalse()
      expect(permisos.tokenSinPermisos()).toBeFalse()
    })
  })

  describe('regular con permisos', () => {
    it('entra solo a los módulos de su array', () => {
      const permisos = crear(usuario({ permisos: ['render'] }))

      expect(permisos.tiene('render')).toBeTrue()
      expect(permisos.tiene('prensa')).toBeFalse()
      expect(permisos.tieneAlguno()).toBeTrue()
      expect(permisos.sinPermisosAsignados()).toBeFalse()
    })
  })

  describe('regular con permisos: []', () => {
    it('no entra a ningún módulo y queda marcado como sin permisos asignados', () => {
      const permisos = crear(usuario({ permisos: [] }))

      expect(permisos.tiene('render')).toBeFalse()
      expect(permisos.tieneAlguno()).toBeFalse()
      expect(permisos.sinPermisosAsignados()).toBeTrue()
    })

    it('NO es una sesión vieja: el token sí trae el campo', () => {
      const permisos = crear(usuario({ permisos: [] }))

      expect(permisos.tokenSinPermisos()).toBeFalse()
    })
  })

  describe('token anterior al deploy (sin el campo permisos)', () => {
    it('se distingue de "sin permisos asignados"', () => {
      const permisos = crear(usuario())

      expect(permisos.tokenSinPermisos()).toBeTrue()
      expect(permisos.sinPermisosAsignados()).toBeFalse()
    })

    it('no habilita ningún módulo mientras tanto', () => {
      const permisos = crear(usuario())

      expect(permisos.tiene('render')).toBeFalse()
      expect(permisos.tieneAlguno()).toBeFalse()
    })
  })

  describe('sin sesión', () => {
    it('no marca sesión vieja ni falta de permisos (no hay usuario)', () => {
      const permisos = crear(null, false)

      expect(permisos.tokenSinPermisos()).toBeFalse()
      expect(permisos.sinPermisosAsignados()).toBeFalse()
    })
  })

  describe('aviso de sesión desactualizada', () => {
    it('arranca apagado, se prende y se descarta', () => {
      const permisos = crear(usuario())

      expect(permisos.sesionDesactualizada()).toBeFalse()

      permisos.marcarSesionDesactualizada()
      expect(permisos.sesionDesactualizada()).toBeTrue()

      permisos.descartarAvisoDeSesion()
      expect(permisos.sesionDesactualizada()).toBeFalse()
    })
  })
})
