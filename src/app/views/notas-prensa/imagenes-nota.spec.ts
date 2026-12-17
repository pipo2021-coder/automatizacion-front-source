import { MAX_IMAGENES, indiceImagenDePagina, nombreDeArchivo, paginasPorImagen, validarImagenes } from './imagenes-nota'

function archivo(nombre: string, bytes = 1024): File {
  return new File([new Uint8Array(bytes)], nombre, { type: 'image/png' })
}

describe('imagenes-nota', () => {
  describe('validarImagenes', () => {
    it('acepta las extensiones admitidas, sin importar mayúsculas', () => {
      const nuevas = [archivo('a.png'), archivo('b.JPG'), archivo('c.jpeg'), archivo('d.WebP')]
      const { aceptadas, rechazos } = validarImagenes(nuevas)

      expect(aceptadas.length).toBe(4)
      expect(rechazos).toEqual([])
    })

    it('rechaza una extensión no admitida y dice por qué', () => {
      const { aceptadas, rechazos } = validarImagenes([archivo('foto.gif')])

      expect(aceptadas).toEqual([])
      expect(rechazos.length).toBe(1)
      expect(rechazos[0].nombre).toBe('foto.gif')
      expect(rechazos[0].motivo).toContain('formato no admitido')
    })

    it('acepta las válidas y rechaza las inválidas de la misma tanda', () => {
      const { aceptadas, rechazos } = validarImagenes([archivo('ok.png'), archivo('mala.pdf'), archivo('ok2.jpg')])

      expect(aceptadas.map((a) => a.name)).toEqual(['ok.png', 'ok2.jpg'])
      expect(rechazos.map((r) => r.nombre)).toEqual(['mala.pdf'])
    })

    it('rechaza un archivo de más de 10 MB', () => {
      const { aceptadas, rechazos } = validarImagenes([archivo('pesada.png', 11 * 1024 * 1024)])

      expect(aceptadas).toEqual([])
      expect(rechazos[0].motivo).toContain('10 MB')
    })

    it('rechaza duplicados contra lo ya elegido', () => {
      const yaElegida = archivo('repetida.png')
      const { aceptadas, rechazos } = validarImagenes([archivo('repetida.png')], [yaElegida])

      expect(aceptadas).toEqual([])
      expect(rechazos[0].motivo).toContain('ya estaba')
    })

    it('rechaza duplicados dentro de la misma tanda', () => {
      const { aceptadas, rechazos } = validarImagenes([archivo('x.png'), archivo('x.png')])

      expect(aceptadas.length).toBe(1)
      expect(rechazos.length).toBe(1)
    })

    it('corta en el máximo de 50 contando las ya elegidas', () => {
      const yaElegidas = Array.from({ length: 48 }, (_, i) => archivo(`vieja-${i}.png`))
      const nuevas = [archivo('n1.png'), archivo('n2.png'), archivo('n3.png')]

      const { aceptadas, rechazos } = validarImagenes(nuevas, yaElegidas)

      expect(aceptadas.length).toBe(2)
      expect(rechazos.length).toBe(1)
      expect(rechazos[0].motivo).toContain(`${MAX_IMAGENES}`)
    })
  })

  describe('indiceImagenDePagina', () => {
    it('reparte round-robin', () => {
      expect([0, 1, 2, 3, 4].map((i) => indiceImagenDePagina(i, 3))).toEqual([0, 1, 2, 0, 1])
    })

    it('con una sola imagen, todas las páginas usan la misma', () => {
      expect([0, 1, 2].map((i) => indiceImagenDePagina(i, 1))).toEqual([0, 0, 0])
    })

    it('sin imágenes no rompe', () => {
      expect(indiceImagenDePagina(3, 0)).toBe(0)
    })
  })

  describe('paginasPorImagen', () => {
    it('reparte parejo cuando divide exacto', () => {
      expect(paginasPorImagen(2, 4)).toEqual([2, 2])
    })

    it('carga las primeras imágenes cuando sobra resto', () => {
      expect(paginasPorImagen(3, 5)).toEqual([2, 2, 1])
    })

    it('deja en cero las imágenes que no llegan a usarse', () => {
      expect(paginasPorImagen(4, 2)).toEqual([1, 1, 0, 0])
    })

    it('sin imágenes devuelve vacío', () => {
      expect(paginasPorImagen(0, 5)).toEqual([])
    })
  })

  describe('nombreDeArchivo', () => {
    it('se queda con el último segmento del path', () => {
      expect(nombreDeArchivo('/data/uploads/nota-123.jpg')).toBe('nota-123.jpg')
    })

    it('devuelve el valor tal cual si no tiene barras', () => {
      expect(nombreDeArchivo('nota.jpg')).toBe('nota.jpg')
    })
  })
})
