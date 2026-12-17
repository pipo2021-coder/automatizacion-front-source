import { contarDestinosDirectos, esPublicableFormulario, permiteHoraExactaDirecta, resolverCaption, resolverHashtags } from './publicar-directo-format'

describe('publicar-directo-format', () => {
  describe('esPublicableFormulario', () => {
    const base = {
      archivo: new File(['x'], 'video.mp4', { type: 'video/mp4' }),
      paginasIds: ['p1'],
      captionCompartido: 'hola',
      hashtagsCompartidos: ['#a'],
    }

    it('true cuando hay archivo, página, caption y hashtag', () => {
      expect(esPublicableFormulario(base)).toBe(true)
    })

    it('false sin archivo', () => {
      expect(esPublicableFormulario({ ...base, archivo: null })).toBe(false)
    })

    it('false sin páginas elegidas', () => {
      expect(esPublicableFormulario({ ...base, paginasIds: [] })).toBe(false)
    })

    it('false con caption vacío o solo espacios', () => {
      expect(esPublicableFormulario({ ...base, captionCompartido: '' })).toBe(false)
      expect(esPublicableFormulario({ ...base, captionCompartido: '   ' })).toBe(false)
    })

    it('false sin hashtags', () => {
      expect(esPublicableFormulario({ ...base, hashtagsCompartidos: [] })).toBe(false)
    })
  })

  describe('resolverCaption', () => {
    it('devuelve el compartido si la página no tiene override', () => {
      expect(resolverCaption('p1', 'compartido', {})).toBe('compartido')
    })

    it('devuelve el override si la página lo tiene', () => {
      expect(resolverCaption('p1', 'compartido', { p1: { caption: 'propio' } })).toBe('propio')
    })
  })

  describe('resolverHashtags', () => {
    it('devuelve los compartidos si la página no tiene override', () => {
      expect(resolverHashtags('p1', ['#a'], {})).toEqual(['#a'])
    })

    it('devuelve el override si la página lo tiene', () => {
      expect(resolverHashtags('p1', ['#a'], { p1: { hashtags: ['#b'] } })).toEqual(['#b'])
    })
  })
})

describe('contarDestinosDirectos / permiteHoraExactaDirecta', () => {
  const ambas = { fb_page_id: '111', ig_business_id: '222' }
  const soloFb = { fb_page_id: '333', ig_business_id: '' }
  const placeholder = { fb_page_id: 'PENDIENTE', ig_business_id: '' }

  it('cuenta un destino por red con id de Meta real', () => {
    expect(contarDestinosDirectos([ambas])).toBe(2)
    expect(contarDestinosDirectos([ambas, soloFb])).toBe(3)
    expect(contarDestinosDirectos([placeholder])).toBe(0)
    expect(contarDestinosDirectos([])).toBe(0)
  })

  it('hora exacta: un destino, o las dos redes de una sola página', () => {
    expect(permiteHoraExactaDirecta([soloFb])).toBe(true)
    expect(permiteHoraExactaDirecta([ambas])).toBe(true)
    expect(permiteHoraExactaDirecta([ambas, placeholder])).toBe(true)
    expect(permiteHoraExactaDirecta([soloFb, { fb_page_id: '444', ig_business_id: '' }])).toBe(false)
    expect(permiteHoraExactaDirecta([ambas, soloFb])).toBe(false)
  })
})
