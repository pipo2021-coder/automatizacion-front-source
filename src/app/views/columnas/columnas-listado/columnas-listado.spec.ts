import { ColumnasListado } from './columnas-listado'

// `colorDe` no toca DI ni el ciclo de vida del componente (no llama
// ngOnInit), así que se instancia directo con mocks vacíos en vez de
// levantar TestBed — la prueba que hace falta acá es puntual: que dos
// estados adyacentes de la barra de progreso (columnas-listado.html)
// no compartan exactamente la misma clase de color y se fundan visualmente.
describe('ColumnasListado.colorDe', () => {
  const componente = new ColumnasListado({} as never, {} as never, {} as never)

  it('programado y publicando comparten el tono info pero no la misma clase', () => {
    const colorProgramado = componente.colorDe('programado')
    const colorPublicando = componente.colorDe('publicando')

    expect(colorProgramado).not.toBe(colorPublicando)
    expect(colorProgramado).toContain('bg-info')
    expect(colorPublicando).toBe('bg-info')
  })
})
