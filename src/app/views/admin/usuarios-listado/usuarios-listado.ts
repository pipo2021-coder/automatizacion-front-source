import { DatePipe } from '@angular/common'
import { HttpErrorResponse } from '@angular/common/http'
import { Component, OnInit, computed, signal } from '@angular/core'
import { PageBreadcrumb } from '@app/components/page-breadcrumb/page-breadcrumb'
import { AuthService } from '@core/services/auth.service'
import { UsuariosService } from '@core/services/usuarios.service'
import { Permiso, UsuarioPublico } from '@/app/types'
import { ESTADO_USUARIO_CLASE, ESTADO_USUARIO_LABEL, estadoUsuario } from './usuarios-listado-format'

@Component({
  selector: 'app-usuarios-listado',
  imports: [DatePipe, PageBreadcrumb],
  templateUrl: './usuarios-listado.html',
  styles: ``,
})
export class UsuariosListado implements OnInit {
  usuarios = signal<UsuarioPublico[]>([])
  loading = signal(true)
  error = signal('')
  accionError = signal('')
  procesandoIds = signal<Set<string>>(new Set())

  miId = computed(() => this.authService.getUser()?.sub ?? null)

  constructor(
    private usuariosService: UsuariosService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.cargarUsuarios()
  }

  cargarUsuarios(): void {
    this.loading.set(true)
    this.error.set('')

    this.usuariosService.listar().subscribe({
      next: (usuarios) => {
        this.usuarios.set(usuarios)
        this.loading.set(false)
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false)
        this.error.set(err.status === 403 ? 'No tienes permiso para ver esta sección.' : 'No se pudieron cargar los usuarios. Vuelve a intentarlo más tarde.')
      },
    })
  }

  estadoLabel(u: UsuarioPublico): string {
    return ESTADO_USUARIO_LABEL[estadoUsuario(u)]
  }

  estadoClase(u: UsuarioPublico): string {
    return ESTADO_USUARIO_CLASE[estadoUsuario(u)]
  }

  puedeAprobar(u: UsuarioPublico): boolean {
    return !u.aprobado && u.email_confirmado
  }

  puedeRechazar(u: UsuarioPublico): boolean {
    return !u.aprobado && u.activo
  }

  esFilaPropia(u: UsuarioPublico): boolean {
    return u.id === this.miId()
  }

  estaProcesando(u: UsuarioPublico): boolean {
    return this.procesandoIds().has(u.id)
  }

  // --- Permisos por módulo -----------------------------------------------

  readonly permisosDisponibles: Array<{ valor: Permiso; label: string }> = [
    { valor: 'render', label: 'Renders' },
    { valor: 'prensa', label: 'Notas de prensa' },
  ]

  permisosDe(u: UsuarioPublico): Permiso[] {
    return u.permisos ?? []
  }

  tienePermiso(u: UsuarioPublico, permiso: Permiso): boolean {
    return this.permisosDe(u).includes(permiso)
  }

  // El PATCH reemplaza el array entero, así que se manda el resultado de
  // aplicar el cambio sobre lo que ya tenía — no solo el permiso tocado.
  togglePermiso(u: UsuarioPublico, permiso: Permiso, habilitado: boolean): void {
    const actuales = this.permisosDe(u)
    const siguientes = habilitado ? [...new Set([...actuales, permiso])] : actuales.filter((p) => p !== permiso)

    this.accionError.set('')
    this.marcarProcesando(u.id, true)

    this.usuariosService.cambiarPermisos(u.id, siguientes).subscribe({
      next: (actualizado) => {
        this.marcarProcesando(u.id, false)
        this.reemplazarFila(actualizado)
      },
      error: (err: HttpErrorResponse) => {
        this.marcarProcesando(u.id, false)
        this.accionError.set(
          err.status === 400 ? 'El backend rechazó esos permisos.' : 'No se pudieron actualizar los permisos. Intenta de nuevo.'
        )
        // Sin esto la casilla queda marcada como si el cambio hubiera
        // entrado: se relee la fila real del backend.
        this.cargarUsuarios()
      },
    })
  }

  // --- Aprobar -----------------------------------------------------------

  // Permisos elegidos en el modal/fila antes de aprobar, por usuario. Un
  // registro nace sin permisos, así que aprobar sin asignar nada deja al
  // usuario chocando contra 403 en todos lados.
  permisosAlAprobar = signal<Map<string, Set<Permiso>>>(new Map())

  permisoAlAprobarMarcado(id: string, permiso: Permiso): boolean {
    return this.permisosAlAprobar().get(id)?.has(permiso) ?? false
  }

  togglePermisoAlAprobar(id: string, permiso: Permiso, marcado: boolean): void {
    this.permisosAlAprobar.update((mapa) => {
      const siguiente = new Map(mapa)
      const actuales = new Set(siguiente.get(id) ?? [])
      if (marcado) actuales.add(permiso)
      else actuales.delete(permiso)
      siguiente.set(id, actuales)
      return siguiente
    })
  }

  aprobar(u: UsuarioPublico): void {
    const elegidos = [...(this.permisosAlAprobar().get(u.id) ?? [])]

    this.accionError.set('')
    this.marcarProcesando(u.id, true)

    // Sin permisos elegidos se aprueba igual (es válido: el admin puede
    // asignarlos después con las casillas de la fila), pero no se manda un
    // PATCH de permisos al pedo.
    const peticion = elegidos.length ? this.usuariosService.aprobarConPermisos(u.id, elegidos) : this.usuariosService.aprobar(u.id)

    peticion.subscribe({
      next: (actualizado) => {
        this.marcarProcesando(u.id, false)
        this.reemplazarFila(actualizado)
      },
      error: () => {
        this.marcarProcesando(u.id, false)
        this.accionError.set('No se pudo aprobar. Intenta de nuevo.')
        // La aprobación puede haber entrado y haber fallado solo el
        // segundo PATCH: se relee para no mostrar un estado inventado.
        this.cargarUsuarios()
      },
    })
  }

  toggleActivo(u: UsuarioPublico, nuevoValor: boolean): void {
    this.accionError.set('')
    this.marcarProcesando(u.id, true)
    this.usuariosService.cambiarEstado(u.id, nuevoValor).subscribe({
      next: (actualizado) => {
        this.marcarProcesando(u.id, false)
        this.reemplazarFila(actualizado)
      },
      error: () => {
        this.marcarProcesando(u.id, false)
        this.accionError.set('No se pudo actualizar el estado. Intenta de nuevo.')
      },
    })
  }

  private marcarProcesando(id: string, activo: boolean): void {
    this.procesandoIds.update((actual) => {
      const nuevo = new Set(actual)
      if (activo) nuevo.add(id)
      else nuevo.delete(id)
      return nuevo
    })
  }

  private reemplazarFila(actualizado: UsuarioPublico): void {
    this.usuarios.update((actual) => actual.map((u) => (u.id === actualizado.id ? actualizado : u)))
  }
}
