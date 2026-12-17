import { TestBed } from '@angular/core/testing'
import { ActivatedRoute } from '@angular/router'
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap'
import { of } from 'rxjs'
import { LayoutService, LayoutState } from './layout.service'

const STORAGE_KEY = '__THEME_CONFIG__'

const estadoGuardado: LayoutState = {
  skin: 'modern',
  theme: 'dark',
  orientation: 'vertical',
  topbarColor: 'dark',
  sidenavSize: 'default',
  sidenavColor: 'light',
  sidenavUser: false,
  width: 'fluid',
  position: 'fixed',
  direction: 'ltr',
  monochrome: false,
}

describe('LayoutService', () => {
  let offcanvasSpy: jasmine.SpyObj<NgbOffcanvas>

  beforeEach(() => {
    offcanvasSpy = jasmine.createSpyObj('NgbOffcanvas', ['open'])

    TestBed.configureTestingModule({
      providers: [
        { provide: NgbOffcanvas, useValue: offcanvasSpy },
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } },
      ],
    })
  })

  afterEach(() => {
    localStorage.removeItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
  })

  it('arranca el estado desde un valor ya guardado en localStorage', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(estadoGuardado))

    const service = TestBed.inject(LayoutService)

    expect(service.state().skin).toBe('modern')
    expect(service.state().theme).toBe('dark')
  })

  it('sin nada guardado, arranca con el estado por defecto (skin retro, theme light)', () => {
    const service = TestBed.inject(LayoutService)

    expect(service.state().skin).toBe('retro')
    expect(service.state().theme).toBe('light')
  })

  it('updateLayout() escribe el estado en localStorage, no en sessionStorage', () => {
    const service = TestBed.inject(LayoutService)

    service.updateLayout({ theme: 'dark' })

    const enLocalStorage = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
    expect(enLocalStorage.theme).toBe('dark')
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('reset() escribe el estado por defecto en localStorage', () => {
    const service = TestBed.inject(LayoutService)
    service.updateLayout({ theme: 'dark' })

    service.reset()

    const enLocalStorage = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
    expect(enLocalStorage.theme).toBe('light')
    expect(enLocalStorage.skin).toBe('retro')
  })

  it('si localStorage.getItem tira, arranca con el estado por defecto sin romper', () => {
    spyOn(localStorage, 'getItem').and.throwError('storage no disponible')

    const service = TestBed.inject(LayoutService)

    expect(service.state().skin).toBe('retro')
    expect(service.state().theme).toBe('light')
  })
})
