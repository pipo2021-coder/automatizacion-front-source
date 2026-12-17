import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { SaludPaginas } from '@/app/types'
import { SaludPaginasCard } from './salud-paginas'

describe('SaludPaginasCard', () => {
  let fixture: ComponentFixture<SaludPaginasCard>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SaludPaginasCard],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(SaludPaginasCard)
  })

  it('muestra los 4 badges de formatos completos con sus conteos', () => {
    const paginas: SaludPaginas = {
      total_paginas: 45,
      por_formatos_completos: { '0': 43, '1': 0, '2': 0, '3': 2 },
      paginas_incompletas: [],
    }
    fixture.componentInstance.paginas = paginas
    fixture.detectChanges()

    const texto = fixture.nativeElement.textContent
    expect(texto).toContain('43')
    expect(texto).toContain('2')
  })

  it('lista las páginas incompletas con link al listado de admin', () => {
    const paginas: SaludPaginas = {
      total_paginas: 45,
      por_formatos_completos: { '0': 43, '1': 0, '2': 0, '3': 2 },
      paginas_incompletas: [{ id: '6a4c', nombre: 'Alteño Alerta', formatos_completos: 1 }],
    }
    fixture.componentInstance.paginas = paginas
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('Alteño Alerta')
    const link = fixture.nativeElement.querySelector('a[href="/admin/paginas"]')
    expect(link).not.toBeNull()
  })

  it('sin páginas incompletas, muestra el mensaje de todo completo', () => {
    const paginas: SaludPaginas = {
      total_paginas: 45,
      por_formatos_completos: { '0': 0, '1': 0, '2': 0, '3': 45 },
      paginas_incompletas: [],
    }
    fixture.componentInstance.paginas = paginas
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('completa')
  })
})
