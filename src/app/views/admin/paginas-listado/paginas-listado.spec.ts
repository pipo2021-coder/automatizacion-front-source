import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { PaginasListado } from './paginas-listado'

describe('PaginasListado', () => {
  let component: PaginasListado
  let fixture: ComponentFixture<PaginasListado>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaginasListado],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents()

    fixture = TestBed.createComponent(PaginasListado)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })
})
