import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { environment } from '@/environments/environment'
import { HashtagsInput } from './hashtags-input'

describe('HashtagsInput', () => {
  let fixture: ComponentFixture<HashtagsInput>
  let httpMock: HttpTestingController

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HashtagsInput],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents()

    fixture = TestBed.createComponent(HashtagsInput)
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => {
    httpMock.verify()
    fixture.destroy()
  })

  function setUp(value: string[] = []) {
    fixture.componentRef.setInput('value', value)
    fixture.detectChanges()
  }

  function chipsVisibles(): string[] {
    const nodos = fixture.nativeElement.querySelectorAll('.tag-chip span')
    return Array.from(nodos).map((el: any) => el.textContent.trim())
  }

  function input(): HTMLInputElement {
    return fixture.nativeElement.querySelector('.tag-field')
  }

  function tipear(texto: string): void {
    const el = input()
    el.value = texto
    el.dispatchEvent(new Event('input'))
    fixture.detectChanges()
  }

  function apretar(key: string): void {
    input().dispatchEvent(new KeyboardEvent('keydown', { key }))
    fixture.detectChanges()
  }

  it('arranca con los chips de value() ya visibles', () => {
    setUp(['#a', '#b'])
    expect(chipsVisibles()).toEqual(['#a', '#b'])
  })

  it('arranca sin chips si value() es un array vacío', () => {
    setUp([])
    expect(chipsVisibles()).toEqual([])
  })

  it('agregar con Enter emite cambio con el array completo', () => {
    setUp(['#a'])
    let recibido: string[] | undefined
    fixture.componentInstance.cambio.subscribe((v) => (recibido = v))

    tipear('b')
    apretar('Enter')

    expect(recibido).toEqual(['#a', '#b'])
  })

  it('agregar con espacio emite cambio (vía clave en móvil)', () => {
    setUp([])
    let recibido: string[] | undefined
    fixture.componentInstance.cambio.subscribe((v) => (recibido = v))

    tipear('bolivia')
    apretar(' ')

    expect(recibido).toEqual(['#bolivia'])
  })

  it('normaliza el término: quita # duplicado y espacios, agrega un solo #', () => {
    setUp([])
    let recibido: string[] | undefined
    fixture.componentInstance.cambio.subscribe((v) => (recibido = v))

    tipear('##Foo')
    apretar('Enter')

    expect(recibido).toEqual(['#Foo'])
  })

  it('no agrega un hashtag duplicado', () => {
    setUp(['#a'])
    let emisiones = 0
    fixture.componentInstance.cambio.subscribe(() => emisiones++)

    tipear('a')
    apretar('Enter')

    expect(emisiones).toBe(0)
  })

  it('el botón + Agregar agrega el término en curso', () => {
    setUp([])
    let recibido: string[] | undefined
    fixture.componentInstance.cambio.subscribe((v) => (recibido = v))

    tipear('nuevo')
    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('.btn')
    boton.click()

    expect(recibido).toEqual(['#nuevo'])
  })

  it('quitar un chip emite cambio con el array actualizado', () => {
    setUp(['#a', '#b'])
    let recibido: string[] | undefined
    fixture.componentInstance.cambio.subscribe((v) => (recibido = v))

    const equis: HTMLButtonElement = fixture.nativeElement.querySelectorAll('.tag-x')[1]
    equis.click()

    expect(recibido).toEqual(['#a'])
  })

  it('Backspace con el input vacío quita el último chip', () => {
    setUp(['#a', '#b'])
    let recibido: string[] | undefined
    fixture.componentInstance.cambio.subscribe((v) => (recibido = v))

    apretar('Backspace')

    expect(recibido).toEqual(['#a'])
  })

  it('escribir dispara HashtagsService.buscar() con debounce', async () => {
    setUp([])
    tipear('bol')

    httpMock.expectNone(`${environment.apiUrl}/hashtags?q=bol&limit=10`)

    await new Promise((resolve) => setTimeout(resolve, 350))

    const req = httpMock.expectOne(`${environment.apiUrl}/hashtags?q=bol&limit=10`)
    expect(req.request.method).toBe('GET')
    req.flush(['#Bolivia', '#BoliviaTransporte'])
  })

  it('un error en la búsqueda de sugerencias no rompe nada', async () => {
    setUp([])
    tipear('x')

    await new Promise((resolve) => setTimeout(resolve, 350))

    const req = httpMock.expectOne(`${environment.apiUrl}/hashtags?q=x&limit=10`)
    expect(() => req.flush('error', { status: 500, statusText: 'Server Error' })).not.toThrow()
  })

  it('cambiar value() externamente actualiza los chips visibles', () => {
    setUp(['#a'])
    fixture.componentRef.setInput('value', ['#a', '#c'])
    fixture.detectChanges()

    expect(chipsVisibles()).toEqual(['#a', '#c'])
  })

  it('una resincronización externa (herencia en vivo) NO emite cambio', () => {
    setUp(['#a'])
    let emisiones = 0
    fixture.componentInstance.cambio.subscribe(() => emisiones++)

    // Simula lo que hace RenderCard/TopBar cuando el campo compartido propaga
    // un value() nuevo por herencia: el padre empuja hashtags que este
    // componente nunca emitió. Al renderizar los chips directo desde value()
    // y emitir `cambio` solo en handlers de usuario, esto no puede producir
    // una emisión espuria (que el padre interpretaría como edición manual y
    // desvincularía el render).
    fixture.componentRef.setInput('value', ['#a', '#c'])
    fixture.detectChanges()

    expect(emisiones).toBe(0)
    expect(chipsVisibles()).toEqual(['#a', '#c'])
  })

  it('al llegar a 10 hashtags esconde el input de escritura', () => {
    setUp(['#1', '#2', '#3', '#4', '#5', '#6', '#7', '#8', '#9', '#10'])
    expect(input()).toBeNull()
  })
})
