import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { environment } from '@/environments/environment'
import { AuthService } from '@core/services/auth.service'
import { Trabajo, TrabajoConRenders } from '@/app/types'
import { TrabajosProgresoService } from './trabajos-progreso.service'

describe('TrabajosProgresoService', () => {
  let service: TrabajosProgresoService
  let httpMock: HttpTestingController

  const trabajo = (id: string, overrides: Partial<Trabajo> = {}): Trabajo => ({
    _id: id,
    usuario_id: 'u1',
    input_path: `input-${id}.mp4`,
    tipo: 'video',
    contexto: `Trabajo ${id}`,
    paginas_ids: ['p1', 'p2', 'p3'],
    estado_general: 'procesando',
    createdAt: '2026-07-07T00:00:00.000Z',
    updatedAt: '2026-07-07T00:00:00.000Z',
    ...overrides,
  })

  // Flushea las dos requests que dispara refrescarDesdeRest() — se llama
  // siempre junta porque las dos salen en paralelo desde el mismo método.
  function flushTrabajos(trabajos: Trabajo[]) {
    httpMock.expectOne(`${environment.apiUrl}/trabajos`).flush(trabajos)
  }

  function flushPublicaciones(entradas: Array<{ trabajoId: string; contexto: string; publicando: number }> = []) {
    httpMock.expectOne(`${environment.apiUrl}/destinos/en-progreso`).flush(entradas)
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: jasmine.createSpyObj('AuthService', ['getToken']) },
      ],
    })

    service = TestBed.inject(TrabajosProgresoService)
    httpMock = TestBed.inject(HttpTestingController)
    ;(TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>).getToken.and.returnValue('fake.token.value')
  })

  afterEach(() => {
    service.detener()
    httpMock.verify()
  })

  it('registrarTrabajoNuevo agrega el trabajo con completados en 0', () => {
    service.registrarTrabajoNuevo(trabajo('t1'))

    expect(service.trabajosCorriendo().get('t1')).toEqual({
      contexto: 'Trabajo t1',
      tipo: 'video',
      completados: 0,
      total: 3,
    })
  })

  it('iniciar() carga los trabajos procesando y su progreso real por id, ignorando los completos', () => {
    service.iniciar()

    flushTrabajos([trabajo('t1'), trabajo('t2', { estado_general: 'completo' })])
    flushPublicaciones()

    const detalle: TrabajoConRenders = {
      trabajo: trabajo('t1'),
      renders: [
        { _id: 'r1', trabajo_id: 't1', pagina_id: 'p1', estado: 'listo', createdAt: '', updatedAt: '' },
        { _id: 'r2', trabajo_id: 't1', pagina_id: 'p2', estado: 'renderizando', createdAt: '', updatedAt: '' },
        { _id: 'r3', trabajo_id: 't1', pagina_id: 'p3', estado: 'pendiente', createdAt: '', updatedAt: '' },
      ],
    }
    httpMock.expectOne(`${environment.apiUrl}/trabajos/t1`).flush(detalle)

    const progreso = service.trabajosCorriendo()
    expect(progreso.get('t1')).toEqual({ contexto: 'Trabajo t1', tipo: 'video', completados: 1, total: 3 })
    expect(progreso.has('t2')).toBe(false)
  })

  it('refrescarDesdeRest saca del mapa un trabajo ya trackeado que pasó a error_generando_textos', () => {
    // Reproduce el hallazgo: el widget ya lo tenía como "corriendo" (ej. via
    // registrarTrabajoNuevo u onProgresoTrabajo) y el próximo refresh REST
    // lo encuentra terminado en error_generando_textos — debe limpiarse del
    // mapa igual que 'completo', no quedar fantasma.
    service.registrarTrabajoNuevo(trabajo('t2'))
    expect(service.trabajosCorriendo().has('t2')).toBe(true)

    service.iniciar()

    flushTrabajos([trabajo('t2', { estado_general: 'error_generando_textos' })])
    flushPublicaciones()

    expect(service.trabajosCorriendo().has('t2')).toBe(false)
  })

  it('refrescarDesdeRest saca del mapa un trabajo que falló al descargar', () => {
    // Mismo agujero que error_generando_textos: 'error_descarga' también es
    // terminal, y un trabajo que nunca llegó a crear renders se queda en 0/0
    // (el conteo de renders no lo puede sacar).
    service.registrarTrabajoNuevo(trabajo('t3'))
    expect(service.trabajosCorriendo().has('t3')).toBe(true)

    service.iniciar()

    flushTrabajos([trabajo('t3', { estado_general: 'error_descarga' })])
    flushPublicaciones()

    expect(service.trabajosCorriendo().has('t3')).toBe(false)
  })

  it('iniciar() también carga las publicaciones en progreso', () => {
    service.iniciar()

    flushTrabajos([])
    flushPublicaciones([{ trabajoId: 't1', contexto: 'Nota de prensa', publicando: 2 }])

    expect(service.publicacionesEnCurso().get('t1')).toEqual({ contexto: 'Nota de prensa', publicando: 2 })
  })

  it('iniciar() es idempotente: una segunda llamada no repite el request', () => {
    service.iniciar()
    flushTrabajos([])
    flushPublicaciones()

    service.iniciar()

    expect(() => httpMock.expectNone(`${environment.apiUrl}/trabajos`)).not.toThrow()
    expect(() => httpMock.expectNone(`${environment.apiUrl}/destinos/en-progreso`)).not.toThrow()
  })

  it('detener() vacía el mapa de trabajos corriendo y el de publicaciones', () => {
    service.registrarTrabajoNuevo(trabajo('t1'))
    ;(service as any).onProgresoPublicaciones({ trabajoId: 't1', contexto: 'Nota de prensa', publicando: 2 })

    service.detener()

    expect(service.trabajosCorriendo().size).toBe(0)
    expect(service.publicacionesEnCurso().size).toBe(0)
  })

  it('refrescarDetalle: si GET /trabajos/:id falla, el trabajo no queda en el mapa', () => {
    service.iniciar()

    flushTrabajos([trabajo('t1')])
    flushPublicaciones()

    httpMock.expectOne(`${environment.apiUrl}/trabajos/t1`).flush('not found', { status: 404, statusText: 'Not Found' })

    expect(service.trabajosCorriendo().has('t1')).toBe(false)
  })

  it('onProgresoTrabajo: un trabajo desconocido se registra al resolver su detalle por fallback', () => {
    // No hay convención de mocking de eventos de socket en este repo (ver
    // job-detail.spec.ts) — se invoca el handler privado directamente para
    // testear esta lógica de negocio puntual.
    ;(service as any).onProgresoTrabajo({ trabajoId: 'unknown-1', completados: 2, total: 5, estadoGeneral: 'procesando' })

    const detalle: TrabajoConRenders = {
      trabajo: trabajo('unknown-1'),
      renders: [],
    }
    httpMock.expectOne(`${environment.apiUrl}/trabajos/unknown-1`).flush(detalle)

    expect(service.trabajosCorriendo().get('unknown-1')).toEqual({
      contexto: 'Trabajo unknown-1',
      tipo: 'video',
      completados: 2,
      total: 5,
    })
  })

  it('onProgresoTrabajo detiene el polling que haya quedado corriendo (ej. tras un connect de socket sin eventos)', () => {
    // Simula el escenario del finding: el socket conectó pero todavía no
    // demostró soportar el contrato (sin evento 'progresoTrabajo' aún), así
    // que el polling sigue activo como fuente de verdad — ver comentario en
    // conectarSocket()/onProgresoTrabajo().
    service.registrarTrabajoNuevo(trabajo('t1'))
    ;(service as any).iniciarPolling()
    expect((service as any).pollingIntervalId).not.toBeNull()

    ;(service as any).onProgresoTrabajo({ trabajoId: 't1', completados: 1, total: 3, estadoGeneral: 'procesando' })

    expect((service as any).pollingIntervalId).toBeNull()
  })

  it('onProgresoPublicaciones upsertea la entrada y detiene el polling', () => {
    ;(service as any).iniciarPolling()
    expect((service as any).pollingIntervalId).not.toBeNull()

    ;(service as any).onProgresoPublicaciones({ trabajoId: 't1', contexto: 'Nota de prensa', publicando: 3 })

    expect(service.publicacionesEnCurso().get('t1')).toEqual({ contexto: 'Nota de prensa', publicando: 3 })
    expect((service as any).pollingIntervalId).toBeNull()
  })

  it('onProgresoPublicaciones con publicando:0 saca la entrada del mapa', () => {
    ;(service as any).onProgresoPublicaciones({ trabajoId: 't1', contexto: 'Nota de prensa', publicando: 2 })
    expect(service.publicacionesEnCurso().has('t1')).toBe(true)

    ;(service as any).onProgresoPublicaciones({ trabajoId: 't1', contexto: 'Nota de prensa', publicando: 0 })

    expect(service.publicacionesEnCurso().has('t1')).toBe(false)
  })

  it('detener() cancela los requests HTTP en vuelo', () => {
    service.iniciar()

    flushTrabajos([trabajo('t1')])
    flushPublicaciones()

    service.detener()

    const pendiente = httpMock.expectOne(`${environment.apiUrl}/trabajos/t1`)
    expect(pendiente.cancelled).toBe(true)
  })
})
