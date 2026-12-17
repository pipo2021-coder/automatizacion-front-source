import { validarUrlOrigen } from './url-origen'

describe('validarUrlOrigen', () => {
  it('acepta un link de TikTok y detecta la plataforma', () => {
    expect(validarUrlOrigen('https://www.tiktok.com/@usuario/video/123')).toEqual({ valida: true, plataforma: 'tiktok' })
  })

  it('acepta el dominio corto vm.tiktok.com', () => {
    expect(validarUrlOrigen('https://vm.tiktok.com/ZM123/')).toEqual({ valida: true, plataforma: 'tiktok' })
  })

  it('acepta Facebook (facebook.com, fb.watch, fb.com)', () => {
    expect(validarUrlOrigen('https://www.facebook.com/watch/?v=1').plataforma).toBe('facebook')
    expect(validarUrlOrigen('https://fb.watch/abc/').plataforma).toBe('facebook')
    expect(validarUrlOrigen('https://fb.com/xyz').plataforma).toBe('facebook')
  })

  it('acepta Instagram (instagram.com, instagr.am)', () => {
    expect(validarUrlOrigen('https://www.instagram.com/reel/abc/').plataforma).toBe('instagram')
    expect(validarUrlOrigen('https://instagr.am/p/abc/').plataforma).toBe('instagram')
  })

  it('rechaza un dominio no soportado', () => {
    expect(validarUrlOrigen('https://youtube.com/watch?v=1')).toEqual({ valida: false })
  })

  it('rechaza una URL malformada', () => {
    expect(validarUrlOrigen('no es una url')).toEqual({ valida: false })
  })

  it('rechaza un protocolo que no sea http/https', () => {
    expect(validarUrlOrigen('ftp://tiktok.com/x')).toEqual({ valida: false })
  })

  it('no confunde un dominio que solo contiene el nombre como substring', () => {
    expect(validarUrlOrigen('https://tiktok.com.evil.co/x')).toEqual({ valida: false })
  })
})
