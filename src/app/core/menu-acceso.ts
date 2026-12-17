import { MenuItemType, Permiso } from '@/app/types'

// Filtrado del menú por rol Y por permisos de módulo. Vivía duplicado en
// los dos app-menu (sidenav y navbar) mirando solo `roles`; al sumar
// permisos se extrajo acá para que ambos apliquen exactamente la misma
// regla — un menú que muestre de más es una promesa que el backend después
// rompe con un 403.
//
// Un ítem se muestra si pasa las dos condiciones:
//   - rol: sin `roles` declarados pasa siempre; con ellos, el rol tiene que estar.
//   - permisos: sin `permisos` declarados pasa siempre; con ellos, alcanza
//     con tener UNO ('cualquiera' = tener al menos un módulo).
//
// Un ítem con hijos que se queda sin hijos visibles desaparece: un
// desplegable vacío no le sirve a nadie.
export interface AccesoUsuario {
  rol?: 'admin' | 'regular'
  esAdmin: boolean
  permisos: Permiso[]
}

export function filtrarMenuPorAcceso(items: MenuItemType[], acceso: AccesoUsuario): MenuItemType[] {
  return items
    .filter((item) => permiteRol(item, acceso) && permitePermiso(item, acceso))
    .map((item) => (item.children ? { ...item, children: filtrarMenuPorAcceso(item.children, acceso) } : item))
    .filter((item) => !item.children || item.children.length > 0)
}

function permiteRol(item: MenuItemType, acceso: AccesoUsuario): boolean {
  if (!item.roles) return true
  return !!acceso.rol && item.roles.includes(acceso.rol)
}

function permitePermiso(item: MenuItemType, acceso: AccesoUsuario): boolean {
  if (!item.permisos?.length) return true
  if (acceso.esAdmin) return true

  return item.permisos.some((requisito) => (requisito === 'cualquiera' ? acceso.permisos.length > 0 : acceso.permisos.includes(requisito)))
}
