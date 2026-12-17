import { agregarHashtagPagina, esEditable, esIncluidoEditable, esProgramable, esPublicableEnRender, esPublicable, hashtagPagina, hashtagRegion, hashtagsATexto, textoAHashtags } from './publicar-trabajo-format'

describe('publicar-trabajo-format', () => {
  describe('hashtagsATexto', () => {
    it('une un array de hashtags con espacios', () => {
      expect(hashtagsATexto(['#Bolivia', '#LaPaz', '#Transporte'])).toBe('#Bolivia #LaPaz #Transporte')
    })

    it('devuelve string vacío para un array vacío', () => {
      expect(hashtagsATexto([])).toBe('')
    })

    it('funciona con un solo hashtag', () => {
      expect(hashtagsATexto(['#Bolivia'])).toBe('#Bolivia')
    })
  })

  describe('textoAHashtags', () => {
    it('separa por espacios simples', () => {
      expect(textoAHashtags('#Bolivia #LaPaz #Transporte')).toEqual(['#Bolivia', '#LaPaz', '#Transporte'])
    })

    it('colapsa espacios múltiples y tabs/saltos de línea', () => {
      expect(textoAHashtags('#Bolivia   #LaPaz\t#Transporte\n#Sur')).toEqual(['#Bolivia', '#LaPaz', '#Transporte', '#Sur'])
    })

    it('descarta espacios al inicio/fin', () => {
      expect(textoAHashtags('  #Bolivia #LaPaz  ')).toEqual(['#Bolivia', '#LaPaz'])
    })

    it('devuelve array vacío para string vacío o solo espacios', () => {
      expect(textoAHashtags('')).toEqual([])
      expect(textoAHashtags('   ')).toEqual([])
    })

    it('es la inversa de hashtagsATexto para un caso simple', () => {
      const original = ['#Bolivia', '#LaPaz']
      expect(textoAHashtags(hashtagsATexto(original))).toEqual(original)
    })
  })

  describe('hashtagPagina', () => {
    it('arma PascalCase sin espacios ni acentos, con # adelante', () => {
      expect(hashtagPagina('Radar Illimani')).toBe('#RadarIllimani')
      expect(hashtagPagina('Alteño Alerta')).toBe('#AltenoAlerta')
      expect(hashtagPagina('Pulso Chuquisaqueño')).toBe('#PulsoChuquisaqueno')
    })

    it('devuelve string vacío si el nombre está vacío o no tiene caracteres alfanuméricos', () => {
      expect(hashtagPagina('')).toBe('')
      expect(hashtagPagina('   ')).toBe('')
      expect(hashtagPagina('!!!')).toBe('')
    })
  })

  describe('hashtagRegion', () => {
    it('arma PascalCase sin espacios ni acentos, con # adelante', () => {
      expect(hashtagRegion('La Paz')).toBe('#LaPaz')
      expect(hashtagRegion('Cochabamba')).toBe('#Cochabamba')
    })

    it('devuelve string vacío si la región es undefined o no tiene caracteres alfanuméricos', () => {
      expect(hashtagRegion(undefined)).toBe('')
      expect(hashtagRegion('')).toBe('')
      expect(hashtagRegion('!!!')).toBe('')
    })
  })

  describe('agregarHashtagPagina', () => {
    it('agrega el tag al final si no está presente', () => {
      expect(agregarHashtagPagina(['#a', '#b'], '#RadarIllimani')).toEqual(['#a', '#b', '#RadarIllimani'])
    })

    it('no duplica el tag si ya está presente', () => {
      expect(agregarHashtagPagina(['#a', '#RadarIllimani'], '#RadarIllimani')).toEqual(['#a', '#RadarIllimani'])
    })

    it('no agrega nada si el tag es vacío', () => {
      expect(agregarHashtagPagina(['#a'], '')).toEqual(['#a'])
    })

    it('funciona con un array de hashtags vacío', () => {
      expect(agregarHashtagPagina([], '#RadarIllimani')).toEqual(['#RadarIllimani'])
    })
  })

  describe('esPublicableEnRender', () => {
    const base = { estado: 'borrador', incluido: true, caption: 'hola', hashtags: ['#a'] }
    it('incluye borradores y programados con contenido (a diferencia de esPublicable)', () => {
      expect(esPublicableEnRender(base)).toBeTrue()
      expect(esPublicableEnRender({ ...base, estado: 'programado' })).toBeTrue()
      expect(esPublicable({ ...base, estado: 'programado' })).toBeFalse()
    })
    it('excluye publicados, en cola y sin contenido', () => {
      expect(esPublicableEnRender({ ...base, estado: 'publicado' })).toBeFalse()
      expect(esPublicableEnRender({ ...base, estado: 'pendiente' })).toBeFalse()
      expect(esPublicableEnRender({ ...base, estado: 'programado', caption: ' ' })).toBeFalse()
    })
  })

  describe('esIncluidoEditable', () => {
    // Brief §3.2: PATCH incluido:false sobre un programado responde 400 —
    // el liberador lo publicaría igual. Solo un borrador cambia "incluido".
    it('solo un borrador puede cambiar "incluido"', () => {
      expect(esIncluidoEditable('borrador')).toBeTrue()
      expect(esIncluidoEditable('programado')).toBeFalse()
      expect(esIncluidoEditable('pendiente')).toBeFalse()
      expect(esIncluidoEditable('publicado')).toBeFalse()
    })
  })

  describe('esProgramable / esEditable', () => {
    const base = { estado: 'borrador', incluido: true, caption: 'hola', hashtags: ['#a'] }

    it('borrador y programado son editables; el resto no', () => {
      expect(esEditable('borrador')).toBeTrue()
      expect(esEditable('programado')).toBeTrue()
      expect(esEditable('pendiente')).toBeFalse()
      expect(esEditable('publicado')).toBeFalse()
    })

    it('programable acepta borrador y programado con contenido', () => {
      expect(esProgramable(base)).toBeTrue()
      expect(esProgramable({ ...base, estado: 'programado' })).toBeTrue()
    })

    it('programable exige incluido, caption y hashtag', () => {
      expect(esProgramable({ ...base, incluido: false })).toBeFalse()
      expect(esProgramable({ ...base, caption: '  ' })).toBeFalse()
      expect(esProgramable({ ...base, hashtags: [] })).toBeFalse()
    })

    it('esPublicable sigue siendo solo borrador', () => {
      expect(esPublicable({ ...base, estado: 'programado' })).toBeFalse()
    })
  })
})
