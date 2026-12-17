import { MenuItemType } from '@/app/types'
import { AccesoUsuario, filtrarMenuPorAcceso } from './menu-acceso'

const menu: MenuItemType[] = [
  { slug: 'dashboard', label: 'Panel', url: '/dashboard', permisos: ['cualquiera'] },
  { slug: 'render', label: 'Crear render', url: '/render/nuevo', permisos: ['render'] },
  { slug: 'prensa', label: 'Notas de prensa', url: '/notas-prensa', permisos: ['prensa'] },
  { slug: 'libre', label: 'Ítem sin restricción', url: '/libre' },
  {
    slug: 'admin',
    label: 'Administración',
    roles: ['admin'],
    children: [{ slug: 'usuarios', label: 'Usuarios', url: '/admin/usuarios', roles: ['admin'] }],
  },
]

function acceso(cambios: Partial<AccesoUsuario> = {}): AccesoUsuario {
  return { rol: 'regular', esAdmin: false, permisos: [], ...cambios }
}

function slugs(items: MenuItemType[]): string[] {
  return items.map((i) => i.slug)
}

describe('filtrarMenuPorAcceso', () => {
  it('un admin ve todo, sin mirar permisos', () => {
    const visible = filtrarMenuPorAcceso(menu, acceso({ rol: 'admin', esAdmin: true }))
    expect(slugs(visible)).toEqual(['dashboard', 'render', 'prensa', 'libre', 'admin'])
  })

  it('con solo render no ve el módulo de prensa', () => {
    const visible = filtrarMenuPorAcceso(menu, acceso({ permisos: ['render'] }))
    expect(slugs(visible)).toEqual(['dashboard', 'render', 'libre'])
  })

  it('con solo prensa no ve el módulo de render', () => {
    const visible = filtrarMenuPorAcceso(menu, acceso({ permisos: ['prensa'] }))
    expect(slugs(visible)).toEqual(['dashboard', 'prensa', 'libre'])
  })

  it('con ambos permisos ve los dos módulos, pero no la sección de admin', () => {
    const visible = filtrarMenuPorAcceso(menu, acceso({ permisos: ['prensa', 'render'] }))
    expect(slugs(visible)).toEqual(['dashboard', 'render', 'prensa', 'libre'])
  })

  it('sin permisos esconde hasta el dashboard ("cualquiera" exige al menos uno)', () => {
    const visible = filtrarMenuPorAcceso(menu, acceso({ permisos: [] }))
    expect(slugs(visible)).toEqual(['libre'])
  })

  it('un ítem sin restricciones declaradas se muestra siempre', () => {
    const visible = filtrarMenuPorAcceso(menu, acceso({ permisos: [] }))
    expect(slugs(visible)).toContain('libre')
  })

  it('una sección cuyos hijos quedan todos ocultos desaparece', () => {
    const conSeccion: MenuItemType[] = [
      {
        slug: 'seccion',
        label: 'Sección',
        children: [{ slug: 'hijo', label: 'Hijo', url: '/x', permisos: ['render'] }],
      },
    ]
    expect(filtrarMenuPorAcceso(conSeccion, acceso({ permisos: ['prensa'] }))).toEqual([])
    expect(slugs(filtrarMenuPorAcceso(conSeccion, acceso({ permisos: ['render'] })))).toEqual(['seccion'])
  })

  it('no muta el menú original', () => {
    const copia = JSON.parse(JSON.stringify(menu))
    filtrarMenuPorAcceso(menu, acceso({ permisos: ['render'] }))
    expect(menu).toEqual(copia)
  })

  describe('editor de capas para usuarios de render', () => {
    // El backend abrió el módulo a `@RequierePermiso('render')` el
    // 2026-09-02. Del lado del menú, los dos ítems vivían dentro del bloque
    // "Administración", cuyo ENCABEZADO lleva `roles: ['admin']`: aunque el
    // ítem no pidiera rol, el bloque lo escondía igual. Este test fija que
    // un usuario de render los VEA.
    const menuReal = [
      {
        label: 'Principal',
        isTitle: true,
        children: [
          { url: '/admin/capas', label: 'Editor de Capas', permisos: ['render'] as const },
          { url: '/admin/paginas', label: 'Línea Gráfica', permisos: ['render'] as const },
        ],
      },
      {
        label: 'Administración',
        isTitle: true,
        roles: ['admin'] as const,
        children: [{ url: '/admin/usuarios', label: 'Usuarios', roles: ['admin'] as const }],
      },
    ] as unknown as Parameters<typeof filtrarMenuPorAcceso>[0]

    it('un usuario con permiso render ve el editor de capas', () => {
      const visible = filtrarMenuPorAcceso(menuReal, {
        rol: 'regular',
        esAdmin: false,
        permisos: ['render'],
      })
      const etiquetas = visible.flatMap((s) => (s.children ?? []).map((c) => c.label))
      expect(etiquetas).toContain('Editor de Capas')
      expect(etiquetas).toContain('Línea Gráfica')
      // Y sigue sin ver lo que de verdad es de admin.
      expect(etiquetas).not.toContain('Usuarios')
    })

    it('un usuario solo de prensa no lo ve', () => {
      const visible = filtrarMenuPorAcceso(menuReal, {
        rol: 'regular',
        esAdmin: false,
        permisos: ['prensa'],
      })
      const etiquetas = visible.flatMap((s) => (s.children ?? []).map((c) => c.label))
      expect(etiquetas).not.toContain('Editor de Capas')
    })

    it('el admin sigue viendo todo', () => {
      const visible = filtrarMenuPorAcceso(menuReal, { rol: 'admin', esAdmin: true, permisos: [] })
      const etiquetas = visible.flatMap((s) => (s.children ?? []).map((c) => c.label))
      expect(etiquetas).toContain('Editor de Capas')
      expect(etiquetas).toContain('Usuarios')
    })
  })
})
