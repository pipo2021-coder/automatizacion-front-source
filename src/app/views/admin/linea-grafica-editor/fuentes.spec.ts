import { Fuente } from '@/app/types'
import {
  agruparPorFamilia,
  etiquetaDeEstilo,
  familiaDe,
  nombreDeArchivo,
  tieneHomonimas,
} from './fuentes'

function fuente(parcial: Partial<Fuente>): Fuente {
  return {
    ruta: 'assets/_fuentes-google/X.ttf',
    familia: 'X',
    subfamilia: 'Regular',
    peso: 400,
    italica: false,
    tamano_bytes: 1000,
    ...parcial,
  }
}

describe('fuentes', () => {
  describe('agruparPorFamilia', () => {
    it('junta los estilos de una familia y ordena por peso, no alfabéticamente', () => {
      // Alfabéticamente "Black" iría primero y "Thin" último: al revés de
      // como se lee una familia tipográfica.
      const lista = [
        fuente({ ruta: 'a/Alegreya-black.ttf', familia: 'Alegreya', subfamilia: 'Black', peso: 900 }),
        fuente({ ruta: 'a/Alegreya-thin.ttf', familia: 'Alegreya', subfamilia: 'Thin', peso: 100 }),
        fuente({ ruta: 'a/Alegreya-regular.ttf', familia: 'Alegreya', subfamilia: 'Regular', peso: 400 }),
      ]

      const [familia] = agruparPorFamilia(lista)

      expect(familia.familia).toBe('Alegreya')
      expect(familia.estilos.map((e) => e.subfamilia)).toEqual(['Thin', 'Regular', 'Black'])
    })

    it('a igual peso, la redonda va antes que la cursiva', () => {
      const lista = [
        fuente({ ruta: 'a/O-bolditalic.ttf', familia: 'Oswald', subfamilia: 'Bold Italic', peso: 700, italica: true }),
        fuente({ ruta: 'a/O-bold.ttf', familia: 'Oswald', subfamilia: 'Bold', peso: 700 }),
      ]

      const [familia] = agruparPorFamilia(lista)

      expect(familia.estilos.map((e) => e.subfamilia)).toEqual(['Bold', 'Bold Italic'])
    })

    it('ordena las familias alfabéticamente', () => {
      const lista = [
        fuente({ familia: 'Oswald' }),
        fuente({ familia: 'Alegreya' }),
      ]
      expect(agruparPorFamilia(lista).map((f) => f.familia)).toEqual(['Alegreya', 'Oswald'])
    })

    it('una fuente sin familia cae en su nombre de archivo, no en un grupo vacío', () => {
      const lista = [fuente({ ruta: 'assets/Pagina/fuente.ttf', familia: '' })]
      expect(agruparPorFamilia(lista)[0].familia).toBe('fuente.ttf')
    })
  })

  describe('homónimas', () => {
    // Caso real: la familia "Archivo" tiene cuatro entradas "Black", dos de
    // ellas byte-idénticas. El backend no las esconde porque alguna puede
    // estar en uso, así que desambiguar es tarea del editor.
    const archivoBlack1 = fuente({ ruta: 'a/ArchivoBlack-1.ttf', familia: 'Archivo', subfamilia: 'Black', peso: 900 })
    const archivoBlack2 = fuente({ ruta: 'a/ArchivoBlack-2.ttf', familia: 'Archivo', subfamilia: 'Black', peso: 900 })
    const oswaldBold = fuente({ ruta: 'a/Oswald-bold.ttf', familia: 'Oswald', subfamilia: 'Bold', peso: 700 })

    it('detecta dos estilos con el mismo nombre en la misma familia', () => {
      expect(tieneHomonimas([archivoBlack1, archivoBlack2, oswaldBold], archivoBlack1)).toBe(true)
      expect(tieneHomonimas([archivoBlack1, archivoBlack2, oswaldBold], oswaldBold)).toBe(false)
    })

    it('agrega el nombre de archivo solo cuando hace falta', () => {
      expect(etiquetaDeEstilo(archivoBlack1, true)).toBe('Black (ArchivoBlack-1.ttf)')
      expect(etiquetaDeEstilo(oswaldBold, false)).toBe('Bold')
    })

    it('una subfamilia vacía se muestra como Regular', () => {
      expect(etiquetaDeEstilo(fuente({ subfamilia: '' }), false)).toBe('Regular')
    })
  })

  describe('familiaDe', () => {
    it('encuentra la familia de la fuente elegida por su ruta', () => {
      const lista = [fuente({ ruta: 'a/Oswald-bold.ttf', familia: 'Oswald' })]
      expect(familiaDe(lista, 'a/Oswald-bold.ttf')).toBe('Oswald')
    })

    it('devuelve null para una fuente propia de la página, que no está en la biblioteca', () => {
      const lista = [fuente({ ruta: 'a/Oswald-bold.ttf', familia: 'Oswald' })]
      expect(familiaDe(lista, 'assets/Alteño Alerta/fuente.ttf')).toBeNull()
    })
  })

  describe('nombreDeArchivo', () => {
    it('funciona con separadores de los dos sistemas', () => {
      expect(nombreDeArchivo('assets/_fuentes-google/Oswald-bold.ttf')).toBe('Oswald-bold.ttf')
      expect(nombreDeArchivo('assets\\Pagina\\fuente.ttf')).toBe('fuente.ttf')
    })
  })
})
