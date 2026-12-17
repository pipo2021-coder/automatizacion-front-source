import { ComponentFixture, TestBed } from '@angular/core/testing'
import { signal } from '@angular/core'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router'
import { Subject, of } from 'rxjs'
import { environment } from '@/environments/environment'
import { DestinoWordpress, EstadoConexionSocket, NotaPrensa } from '@/app/types'
import { NotasPrensaWebsocketService } from '@core/services/notas-prensa-websocket.service'
import { NotaPrensaDetalle } from './nota-prensa-detalle'

function nota(overrides: Partial<NotaPrensa> = {}): NotaPrensa {
  return {
    _id: 'n1',
    usuario_id: 'u1',
    titulo: 'Título',
    cuerpo: 'Cuerpo',
    categoria_slug: 'sociedad',
    paginas_ids: ['p1'],
    estado_general: 'completo',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    imagen_path: 'foo.png',
    ...overrides,
  }
}

function destinoWp(overrides: Partial<DestinoWordpress> = {}): DestinoWordpress {
  return {
    _id: 'd1',
    nota_id: 'n1',
    pagina_id: 'p1',
    estado: 'pendiente',
    intentos: 0,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  }
}

describe('NotaPrensaDetalle', () => {
  let fixture: ComponentFixture<NotaPrensaDetalle>
  let comp: NotaPrensaDetalle
  let httpMock: HttpTestingController

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotaPrensaDetalle],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: 'n1' }) },
            paramMap: of(convertToParamMap({ id: 'n1' })),
          },
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(NotaPrensaDetalle)
    comp = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
    fixture.detectChanges()

    // Carga inicial disparada por ngOnInit (patrón de job-detail.spec.ts):
    // sin token de auth, el websocket real cae a 'rechazado' sin abrir
    // socket, así que solo hay que flushear los dos GET.
    httpMock.expectOne(`${environment.apiUrl}/paginas?modo=wordpress`).flush([])
    httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`).flush({ nota: nota(), destinos: [destinoWp()] })
  })

  afterEach(() => {
    comp.ngOnDestroy()
    httpMock.verify()
  })

  it('publicarAhora recarga el detalle', () => {
    comp.publicarAhora('d1')

    httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1/destinos/d1/publicar-ahora`).flush({})
    httpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`).flush({ nota: nota(), destinos: [] })

    expect(comp.destinos().length).toBe(0)
  })

  it('hayProgramados refleja los destinos', () => {
    comp.destinos.set([destinoWp({ estado: 'programado' })])
    expect(comp.hayProgramados()).toBeTrue()
  })

  it('no repollea el detalle en un tick del intervalo mientras el socket está conectado', () => {
    // publicarAhora() reinicia el polling sin mirar el estado del socket
    // (mismo patrón que columna-detalle no tenía: era la causa real del
    // repolleo de horas). Este test fuerza el socket a 'conectado' desde
    // el arranque (mismo mock que job-detail.spec.ts) para probar que el
    // intervalo, ya en marcha, igual se salta el GET en cada tick.
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [NotaPrensaDetalle],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: 'n1' }) },
            paramMap: of(convertToParamMap({ id: 'n1' })),
          },
        },
        {
          provide: NotasPrensaWebsocketService,
          useValue: {
            estadoConexion: () => signal<EstadoConexionSocket>('conectado'),
            conectar: () => {},
            desconectar: () => {},
            eventos: () => new Subject<unknown>().asObservable(),
          },
        },
      ],
    }).compileComponents()

    const localFixture = TestBed.createComponent(NotaPrensaDetalle)
    const localComp = localFixture.componentInstance
    localFixture.detectChanges()

    const localHttpMock = TestBed.inject(HttpTestingController)
    localHttpMock.expectOne(`${environment.apiUrl}/paginas?modo=wordpress`).flush([])
    localHttpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`).flush({ nota: nota(), destinos: [destinoWp()] })

    // El intervalo tiene que crearse CON el reloj falso ya instalado — si
    // no, tick() no lo dispara (setInterval real vs. clock simulado).
    jasmine.clock().install()
    try {
      localComp.publicarAhora('d1')
      localHttpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1/destinos/d1/publicar-ahora`).flush({})
      localHttpMock.expectOne(`${environment.apiUrl}/notas-prensa/n1`).flush({ nota: nota(), destinos: [destinoWp()] })

      expect(localComp.poleando()).toBe(true)

      jasmine.clock().tick(3500)
      localHttpMock.expectNone(`${environment.apiUrl}/notas-prensa/n1`)
    } finally {
      jasmine.clock().uninstall()
    }

    localComp.ngOnDestroy()
    localHttpMock.verify()
  })
})
