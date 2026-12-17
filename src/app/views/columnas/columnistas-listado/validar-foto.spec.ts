import { validarFoto } from './validar-foto'

describe('validarFoto', () => {
  const archivo = (nombre: string, tipo: string, bytes: number): File => {
    const contenido = new Uint8Array(bytes)
    return new File([contenido], nombre, { type: tipo })
  }

  it('acepta png, jpg, jpeg y webp', () => {
    expect(validarFoto(archivo('a.png', 'image/png', 1000))).toBeNull()
    expect(validarFoto(archivo('a.jpg', 'image/jpeg', 1000))).toBeNull()
    expect(validarFoto(archivo('a.jpeg', 'image/jpeg', 1000))).toBeNull()
    expect(validarFoto(archivo('a.webp', 'image/webp', 1000))).toBeNull()
  })

  it('rechaza otros formatos nombrando los aceptados', () => {
    const error = validarFoto(archivo('a.gif', 'image/gif', 1000))
    expect(error).toContain('PNG')
    expect(error).toContain('WEBP')
  })

  it('rechaza archivos de más de 10 MB', () => {
    expect(validarFoto(archivo('a.png', 'image/png', 10 * 1024 * 1024 + 1))).toContain('10 MB')
  })

  it('acepta exactamente 10 MB', () => {
    expect(validarFoto(archivo('a.png', 'image/png', 10 * 1024 * 1024))).toBeNull()
  })
})
