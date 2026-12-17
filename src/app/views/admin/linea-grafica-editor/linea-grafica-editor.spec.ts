import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { ActivatedRoute } from '@angular/router'
import { Capa } from '@/app/types'
import { LineaGraficaEditor } from './linea-grafica-editor'

// El componente lee `id` y `formato` de la ruta en ngOnInit y dispara dos
// llamadas HTTP. Acá no se prueba esa carga: los tests setean `documento` a
// mano y ejercitan los gestos, así que alcanza con un stub de ruta y el
// backend HTTP de testing para que nada salga a la red.
const RUTA_STUB = {
  snapshot: {
    paramMap: {
      get: (clave: string) => (clave === 'id' ? 'pagina-1' : 'vertical'),
    },
  },
}

// Un documento vertical real: 1080 de ancho canónico contra los 460 px del
// lienzo da la misma escala que usan escala.spec.ts y geometria.spec.ts.
function documentoDePrueba(capas: Capa[]) {
  return { capas, canonical_width: 1080, canonical_height: 1920 }
}

const FORMA = {
  id: 'f1',
  nombre: 'f',
  tipo: 'forma',
  visible: true,
  bloqueada: false,
  x: 200,
  y: 700,
  w: 300,
  h: 200,
  relleno: { modo: 'solido', color: '#000' },
} as unknown as Capa

describe('LineaGraficaEditor', () => {
  let fixture: ComponentFixture<LineaGraficaEditor>
  let componente: LineaGraficaEditor

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LineaGraficaEditor],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: RUTA_STUB },
      ],
    }).compileComponents()
    fixture = TestBed.createComponent(LineaGraficaEditor)
    componente = fixture.componentInstance
  })

  describe('redimensión por tirador', () => {
    it('guarda canónicas, no píxeles de pantalla', () => {
      componente.documento.set(documentoDePrueba([FORMA]))
      const capa = componente.documento()!.capas[0]

      componente.empezarRedimension(capa, 'e', new MouseEvent('mousedown', { clientX: 0, clientY: 0 }))
      componente.moverRedimension(new MouseEvent('mousemove', { clientX: 40, clientY: 0 }))
      componente.terminarRedimension()

      // 40 px con escala 460/1080 son 94 canónicas: 300 + 94 = 394. Si la
      // implementación guardara píxeles de pantalla, acá habría 340.
      expect(componente.documento()!.capas[0].w).toBe(394)
      expect(componente.documento()!.capas[0].x).toBe(200)
    })

    it('una capa bloqueada no arranca la redimensión', () => {
      componente.documento.set(documentoDePrueba([{ ...FORMA, bloqueada: true } as Capa]))
      const capa = componente.documento()!.capas[0]

      componente.empezarRedimension(capa, 'e', new MouseEvent('mousedown', { clientX: 0, clientY: 0 }))
      componente.moverRedimension(new MouseEvent('mousemove', { clientX: 40, clientY: 0 }))
      componente.terminarRedimension()

      expect(componente.documento()!.capas[0].w).toBe(300)
    })

    // Sin esto el método quedaría muerto: el preview del gesto no se vería y
    // la capa saltaría recién al soltar.
    it('la caja dibujada refleja el gesto en curso, sin tocar el documento', () => {
      componente.documento.set(documentoDePrueba([FORMA]))
      const capa = componente.documento()!.capas[0]

      componente.empezarRedimension(capa, 'e', new MouseEvent('mousedown', { clientX: 0, clientY: 0 }))
      componente.moverRedimension(new MouseEvent('mousemove', { clientX: 40, clientY: 0 }))

      // 394 canónicas a escala 460/1080 son 168 px de pantalla.
      expect(componente.cajaDibujada(capa).w).toBe(168)
      expect(componente.documento()!.capas[0].w).toBe(300)

      componente.terminarRedimension()
    })
  })

  describe('snapping al arrastrar', () => {
    // Arrastrar 25 px de pantalla hacia la izquierda deja x en 60 - 59 = 1
    // canónica, dentro de la tolerancia del borde 0 del lienzo.
    it('pega la capa al borde del lienzo al soltar', () => {
      componente.documento.set(documentoDePrueba([{ ...FORMA, x: 60 } as Capa]))
      const capa = componente.documento()!.capas[0]

      componente.empezarArrastre(capa, new MouseEvent('mousedown', { clientX: 100, clientY: 0 }))
      componente.moverArrastre(new MouseEvent('mousemove', { clientX: 75, clientY: 0 }))
      componente.terminarArrastre()

      expect(componente.documento()!.capas[0].x).toBe(0)
    })

    it('con Alt no pega', () => {
      componente.documento.set(documentoDePrueba([{ ...FORMA, x: 60 } as Capa]))
      const capa = componente.documento()!.capas[0]

      componente.empezarArrastre(capa, new MouseEvent('mousedown', { clientX: 100, clientY: 0 }))
      componente.moverArrastre(new MouseEvent('mousemove', { clientX: 75, clientY: 0, altKey: true }))
      componente.terminarArrastre()

      expect(componente.documento()!.capas[0].x).toBe(1)
    })

    it('limpia las guías al soltar', () => {
      componente.documento.set(documentoDePrueba([{ ...FORMA, x: 60 } as Capa]))
      const capa = componente.documento()!.capas[0]

      componente.empezarArrastre(capa, new MouseEvent('mousedown', { clientX: 100, clientY: 0 }))
      componente.moverArrastre(new MouseEvent('mousemove', { clientX: 75, clientY: 0 }))
      componente.terminarArrastre()

      expect(componente.guiasX()).toEqual([])
      expect(componente.guiasY()).toEqual([])
    })
  })

  describe('reordenar arrastrando', () => {
    it('respeta que la lista se muestra invertida respecto del array', () => {
      componente.documento.set(
        documentoDePrueba([
          {
            id: 'fondo', nombre: 'Fondo', tipo: 'imagen', visible: true, bloqueada: false,
            x: 0, y: 0, w: 1080, h: 1920, archivo: 'a.svg', ajuste: 'contener',
          },
          {
            id: 'contenido', nombre: 'Contenido', tipo: 'contenido', visible: true,
            bloqueada: false, x: 0, y: 0, w: 1080, h: 1080, ajuste: 'contener',
          },
          {
            id: 'logo', nombre: 'Logo', tipo: 'imagen', visible: true, bloqueada: false,
            x: 40, y: 40, w: 200, h: 80, archivo: 'b.svg', ajuste: 'contener',
          },
        ] as unknown as Capa[]),
      )

      // La lista muestra [logo, contenido, fondo]. Arrastrar la fila 0 (logo)
      // a la fila 2 tiene que dejar el ARRAY como [logo, fondo, contenido]:
      // logo pasa a ser la capa de más abajo. Si alguien usa el índice del CDK
      // tal cual, queda al revés y el logo termina tapado por el fondo.
      componente.soltarCapa({ previousIndex: 0, currentIndex: 2 } as never)

      expect(componente.documento()!.capas.map((c) => c.id)).toEqual([
        'logo',
        'fondo',
        'contenido',
      ])
    })
  })

  describe('deshacer / rehacer', () => {
    it('devuelve la capa a su posición anterior y la trae de vuelta', () => {
      componente.documento.set(documentoDePrueba([FORMA]))
      componente.reiniciarHistorial()

      componente.actualizarCapa('f1', { x: 500 } as Partial<Capa>)
      expect(componente.documento()!.capas[0].x).toBe(500)

      componente.deshacerCambio()
      expect(componente.documento()!.capas[0].x).toBe(200)

      componente.rehacerCambio()
      expect(componente.documento()!.capas[0].x).toBe(500)
    })

    // Guardar es el punto de partida nuevo: deshacer después de guardar no
    // puede "desguardar" — el servidor ya tiene esa pila.
    it('reiniciar el historial deja nada que deshacer', () => {
      componente.documento.set(documentoDePrueba([FORMA]))
      componente.reiniciarHistorial()
      componente.actualizarCapa('f1', { x: 500 } as Partial<Capa>)
      expect(componente.puedeDeshacer()).toBe(true)

      componente.reiniciarHistorial()
      expect(componente.puedeDeshacer()).toBe(false)
    })

    // Deshacer no es un cambio nuevo: si registrara, cada deshacer empujaría
    // una entrada y nunca se llegaría al principio.
    it('deshacer no se registra a sí mismo como cambio', () => {
      componente.documento.set(documentoDePrueba([FORMA]))
      componente.reiniciarHistorial()
      componente.actualizarCapa('f1', { x: 500 } as Partial<Capa>)
      componente.actualizarCapa('f1', { x: 600 } as Partial<Capa>)

      componente.deshacerCambio()
      componente.deshacerCambio()

      expect(componente.documento()!.capas[0].x).toBe(200)
      expect(componente.puedeDeshacer()).toBe(false)
    })
  })

  describe('zoom', () => {
    it('cambia el ancho dibujado sin tocar las coordenadas guardadas', () => {
      componente.documento.set(documentoDePrueba([FORMA]))
      const anchoInicial = componente.anchoLienzoPx()

      componente.zoom(1.5)

      expect(componente.anchoLienzoPx()).toBeGreaterThan(anchoInicial)
      // Lo que NO puede pasar: que el zoom toque el documento. Es estado de la
      // vista, no del diseño — si el zoom modificara x/y/w/h, acercarse para
      // trabajar cómodo desplazaría el diseño real.
      expect(componente.documento()!.capas[0].x).toBe(200)
      expect(componente.documento()!.capas[0].w).toBe(300)
    })

    it('no se pasa de los topes', () => {
      componente.documento.set(documentoDePrueba([FORMA]))
      for (let i = 0; i < 20; i++) componente.zoom(1.25)
      const maximo = componente.anchoLienzo()
      componente.zoom(1.25)
      expect(componente.anchoLienzo()).toBe(maximo)
    })
  })

  // Una capa de texto: es la que expone los dos agujeros de abajo.
  const TITULO = {
    id: 't1',
    nombre: 'Titular',
    tipo: 'titulo',
    visible: true,
    bloqueada: false,
    x: 80,
    y: 1400,
    w: 900,
    h: 300,
    fuente: 'x.ttf',
    tamano: 64,
    color: '#fff',
    anchor: 'abajo',
    align: 'izquierda',
  } as unknown as Capa

  describe('medición al cargar', () => {
    it('mide las capas de texto apenas llega el documento', () => {
      const http = TestBed.inject(HttpTestingController)

      fixture.detectChanges() // ngOnInit: GET del documento + GET de piezas

      http.expectOne((r) => r.url.endsWith('/piezas')).flush([])
      http
        .expectOne((r) => r.method === 'GET' && r.url.endsWith('/linea-grafica/vertical'))
        .flush(documentoDePrueba([TITULO]))

      // Sin esto el editor ABRE VACÍO: `lineasDe()` solo se puebla desde
      // /medir, y la única puerta a /medir era tipear en "Titular de prueba".
      // Una capa de texto sin medición se dibuja como caja punteada, así que
      // el diseño entero parece no existir hasta que tocás ese input.
      const medicion = http.expectOne((r) => r.url.endsWith('/medir'))
      expect(medicion.request.body.capaId).toBe('t1')
      medicion.flush({ lineas: ['una línea'], fontSizePx: 48 })

      expect(componente.lineasDe(TITULO)).toEqual(['una línea'])
    })
  })

  describe('previsualizar', () => {
    it('NO escribe: pide el render sin guardar antes', () => {
      const http = TestBed.inject(HttpTestingController)
      componente.paginaId.set('pagina-1')
      componente.documento.set(documentoDePrueba([FORMA]))

      componente.previsualizar()

      // Este botón guardó durante unas horas, para que el preview reflejara
      // los cambios sin guardar. Bastó un arrastre accidental y un click para
      // dejar la capa `logo` de una página real en `y: -502` —fuera del
      // lienzo— y sellada en la base. Mirar no puede escribir.
      http.expectNone((r) => r.method === 'PUT')

      const preview = http.expectOne((r) => r.url.endsWith('/preview'))
      expect(preview.request.method).toBe('POST')
      preview.flush(new Blob(['x']))
      expect(componente.previewUrl()).toBeTruthy()
    })
  })

  describe('piezas de una capa imagen', () => {
    const IMAGEN = {
      id: 'logo',
      nombre: 'Logo',
      tipo: 'imagen',
      visible: true,
      bloqueada: false,
      x: 0,
      y: 0,
      w: 1080,
      h: 1920,
      archivo: 'assets/_piezas/66f/9f1c2b3a-uuid.svg',
      ajuste: 'contener',
    } as unknown as Capa

    it('encuentra la pieza por su ruta, no por el id suelto', () => {
      // En disco la pieza se guarda como `<uuid><extensión>`, así que su
      // ruta NUNCA termina en el id. El matching viejo
      // (`archivo.endsWith(pieza.id)`) no acertaba jamás y toda capa imagen
      // quedaba sin dibujar, incluso con su pieza bien elegida en el panel.
      componente.piezas.set([
        { id: '9f1c2b3a-uuid', archivo: 'assets/_piezas/66f/9f1c2b3a-uuid.svg', nombre_original: 'logo.svg', bytes: 10 },
      ])
      componente['urlsPorPieza'].set({ '9f1c2b3a-uuid': 'blob:x' })

      expect(componente.urlPieza(IMAGEN)).toBe('blob:x')
      expect(componente.piezaFaltante(IMAGEN)).toBe(false)
    })

    it('baja por la ruta de capa el artboard del .zip que no está en la biblioteca', () => {
      // Las capas `fondo`/`logo` de una página armada con `.zip` apuntan a
      // `assets/<Página>/...`, fuera de `_piezas/`: no tienen id de pieza y
      // `/piezas/:piezaId/archivo` no las puede servir. Para ésas está
      // `/capas/:capaId/archivo`.
      const http = TestBed.inject(HttpTestingController)
      const delZip = { ...IMAGEN, id: 'fondo', archivo: 'assets/Alteno Alerta/FONDO VERTICAL.svg' } as unknown as Capa

      fixture.detectChanges()
      http.expectOne((r) => r.url.endsWith('/piezas')).flush([])
      http
        .expectOne((r) => r.method === 'GET' && r.url.endsWith('/linea-grafica/vertical'))
        .flush(documentoDePrueba([delZip]))

      http
        .expectOne((r) => r.url.endsWith('/linea-grafica/vertical/capas/fondo/archivo'))
        .flush(new Blob(['<svg/>']))

      expect(componente.urlPieza(delZip)).toBeTruthy()
      expect(componente.piezaFaltante(delZip)).toBe(false)
    })

    it('no pide la ruta de capa si la pieza está en la biblioteca', () => {
      // La biblioteca tiene prioridad a propósito: `/capas/:capaId/archivo` lo
      // resuelve el backend contra el documento GUARDADO, así que repuntar una
      // capa a otra pieza y no guardar todavía devolvería el archivo viejo.
      const http = TestBed.inject(HttpTestingController)

      fixture.detectChanges()
      http
        .expectOne((r) => r.url.endsWith('/piezas'))
        .flush([
          { id: '9f1c2b3a-uuid', archivo: 'assets/_piezas/66f/9f1c2b3a-uuid.svg', nombre_original: 'logo.svg', bytes: 10 },
        ])
      http
        .expectOne((r) => r.method === 'GET' && r.url.endsWith('/linea-grafica/vertical'))
        .flush(documentoDePrueba([IMAGEN]))

      http.expectNone((r) => r.url.includes('/capas/'))
      http.expectOne((r) => r.url.endsWith('/piezas/9f1c2b3a-uuid/archivo')).flush(new Blob(['<svg/>']))
      expect(componente.urlPieza(IMAGEN)).toBeTruthy()
    })

    it('avisa en la capa cuando su archivo no se pudo bajar', () => {
      const http = TestBed.inject(HttpTestingController)
      const roto = { ...IMAGEN, id: 'fondo', archivo: 'assets/Alteno Alerta/NO ESTA.svg' } as unknown as Capa

      fixture.detectChanges()
      http.expectOne((r) => r.url.endsWith('/piezas')).flush([])
      http
        .expectOne((r) => r.method === 'GET' && r.url.endsWith('/linea-grafica/vertical'))
        .flush(documentoDePrueba([roto]))

      http
        .expectOne((r) => r.url.endsWith('/capas/fondo/archivo'))
        .flush(new Blob(['no existe']), { status: 404, statusText: 'Not Found' })

      expect(componente.piezaFaltante(roto)).toBe(true)
      // Y no reintenta en cada ciclo de detección de cambios.
      fixture.detectChanges()
      http.expectNone((r) => r.url.endsWith('/capas/fondo/archivo'))
    })
  })

  describe('desplegables', () => {
    it('no dependen del JavaScript de Bootstrap, que este proyecto no carga', () => {
      // `data-bs-toggle="dropdown"` es la API JS de Bootstrap. Acá se usa
      // @ng-bootstrap y `window.bootstrap` es undefined en producción
      // (verificado en el navegador), así que ese atributo deja el menú
      // muerto: no abre nunca, sin ningún error. Los dos desplegables del
      // editor —"Copiar desde" y "+ Agregar capa"— estuvieron así hasta que
      // un usuario reportó que no podía agregar capas.
      componente.documento.set(documentoDePrueba([FORMA]))
      fixture.detectChanges()

      const html: string = fixture.nativeElement.innerHTML
      expect(html).not.toContain('data-bs-toggle')
    })
  })
})
