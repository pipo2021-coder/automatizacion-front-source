import { CATEGORIAS_WORDPRESS } from '@core/services/notas-prensa.service'
import { categoriaBadgeClass } from './categorias-color'

describe('categorias-color', () => {
  it('da una clase distinta a cada categoría conocida', () => {
    const clases = CATEGORIAS_WORDPRESS.map((c) => categoriaBadgeClass(c.slug))
    expect(new Set(clases).size).toBe(CATEGORIAS_WORDPRESS.length)
  })

  it('cubre todas las categorías del set oficial (ninguna cae al default)', () => {
    const porDefecto = categoriaBadgeClass('slug-inexistente')
    for (const categoria of CATEGORIAS_WORDPRESS) {
      expect(categoriaBadgeClass(categoria.slug)).not.toBe(porDefecto)
    }
  })

  it('una categoría desconocida cae a un badge neutro en vez de romper', () => {
    expect(categoriaBadgeClass('categoria-nueva-del-backend')).toBe('bg-light text-muted')
  })
})
