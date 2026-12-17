import { limpiarHtmlPegado, normalizarEspaciosHtml } from './html-permitido'

describe('limpiarHtmlPegado', () => {
  it('deja pasar la lista blanca completa', () => {
    const html =
      '<p>Texto</p><h2>Título</h2><h3>Subtítulo</h3><ul><li>uno</li></ul><ol><li>dos</li></ol>' +
      '<blockquote>cita</blockquote><a href="https://ejemplo.bo">link</a><br>'

    expect(limpiarHtmlPegado(html)).toBe(html)
  })

  it('normaliza <b> y <i> a <strong> y <em>', () => {
    expect(limpiarHtmlPegado('<p><b>negrita</b> y <i>itálica</i></p>')).toBe('<p><strong>negrita</strong> y <em>itálica</em></p>')
  })

  it('desenvuelve las etiquetas no permitidas y conserva su texto', () => {
    expect(limpiarHtmlPegado('<div><p>Sobrevive</p></div>')).toBe('<p>Sobrevive</p>')
    expect(limpiarHtmlPegado('<span>suelto</span>')).toBe('suelto')
  })

  it('descarta tablas enteras conservando el texto de las celdas', () => {
    // `table` está deliberadamente fuera de la lista: ningún tema la estila.
    const salida = limpiarHtmlPegado('<table><tr><td>celda</td></tr></table>')
    expect(salida).not.toContain('<table')
    expect(salida).toContain('celda')
  })

  it('elimina script y style con todo su contenido', () => {
    expect(limpiarHtmlPegado('<p>ok</p><script>alert(1)</script>')).toBe('<p>ok</p>')
    expect(limpiarHtmlPegado('<style>.x{color:red}</style><p>ok</p>')).toBe('<p>ok</p>')
    expect(limpiarHtmlPegado('<iframe src="https://x.com"></iframe><p>ok</p>')).toBe('<p>ok</p>')
  })

  it('quita atributos: on*, style, class', () => {
    expect(limpiarHtmlPegado('<p onclick="robar()" style="color:red" class="x">Texto</p>')).toBe('<p>Texto</p>')
  })

  it('conserva href http y https, y desenvuelve el resto de los enlaces', () => {
    expect(limpiarHtmlPegado('<a href="http://ejemplo.bo">a</a>')).toBe('<a href="http://ejemplo.bo">a</a>')
    expect(limpiarHtmlPegado('<a href="javascript:alert(1)">peligro</a>')).toBe('peligro')
    expect(limpiarHtmlPegado('<a>sin href</a>')).toBe('sin href')
  })

  it('no rompe con entrada vacía', () => {
    expect(limpiarHtmlPegado('')).toBe('')
  })

  it('convierte los espacios duros pegados desde Word en espacios normales', () => {
    // Bug real: una columna publicada quedó con 832 espacios duros y 0
    // normales. Sin punto de corte, el párrafo entero se comporta como una
    // palabra sola y se desborda del ancho de lectura en los 22 sitios.
    const salida = limpiarHtmlPegado('<p>Es\u00a0un\u00a0mal\u00a0gobierno</p>')

    expect(salida).toBe('<p>Es un mal gobierno</p>')
    expect(salida).not.toContain('\u00a0')
    expect(salida).not.toContain('&nbsp;')
  })
})

describe('normalizarEspaciosHtml', () => {
  it('limpia los espacios duros conservando el marcado', () => {
    expect(normalizarEspaciosHtml('<p><strong>Hola\u00a0mundo</strong></p>')).toBe('<p><strong>Hola mundo</strong></p>')
  })

  it('tambien limpia la entidad &nbsp;', () => {
    expect(normalizarEspaciosHtml('<p>Hola&nbsp;mundo</p>')).toBe('<p>Hola mundo</p>')
  })

  it('deja intacto un HTML que no tiene espacios duros', () => {
    const html = '<p>Hola mundo</p>'
    expect(normalizarEspaciosHtml(html)).toBe(html)
  })
})
