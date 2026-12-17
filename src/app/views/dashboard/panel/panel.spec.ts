import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { environment } from '@/environments/environment'
import { DashboardResponse } from '@/app/types'
import { Panel } from './panel'

describe('Panel', () => {
  let component: Panel
  let fixture: ComponentFixture<Panel>
  let httpMock: HttpTestingController

  const respuestaPersonal: DashboardResponse = {
    personal: {
      actividad: {
        trabajos_7d: 12,
        trabajos_en_curso: 1,
        renders_por_estado: { pendiente: 0, renderizando: 1, listo: 8, error: 1, aceptado: 5, descartado: 1, guardado: 2 },
        tasa_exito_7d: 88.9,
        serie_diaria: [{ fecha: '2026-07-01', trabajos: 2 }],
      },
      rendimiento: {
        tiempo_cola_promedio_ms: 1200,
        tiempo_render_promedio_ms: 4300,
        renders_en_cola_ahora: 0,
        renders_activos_ahora: 1,
      },
      publicaciones: {
        publicaciones_7d: 9,
        publicaciones_por_estado: { borrador: 1, programado: 0, pendiente: 0, publicando: 1, publicado: 6, error: 1 },
        tasa_exito_7d: 85.7,
      },
    },
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Panel],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents()

    fixture = TestBed.createComponent(Panel)
    component = fixture.componentInstance
    httpMock = TestBed.inject(HttpTestingController)
  })

  afterEach(() => httpMock.verify())

  it('pide GET /dashboard al montarse y muestra la sección personal', () => {
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/dashboard`).flush(respuestaPersonal)
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('app-seccion-dashboard')).not.toBeNull()
    expect(fixture.nativeElement.querySelector('app-salud-paginas')).toBeNull()
  })

  it('con respuesta.global presente, muestra también la vista global y salud de páginas', () => {
    const respuestaAdmin: DashboardResponse = {
      ...respuestaPersonal,
      global: {
        ...respuestaPersonal.personal,
        actividad: { ...respuestaPersonal.personal.actividad, usuarios_activos_7d: 3 },
        paginas: { total_paginas: 45, por_formatos_completos: { '0': 43, '1': 0, '2': 0, '3': 2 }, paginas_incompletas: [] },
      },
    }

    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/dashboard`).flush(respuestaAdmin)
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelectorAll('app-seccion-dashboard').length).toBe(2)
    expect(fixture.nativeElement.querySelector('app-salud-paginas')).not.toBeNull()
  })

  it('si el GET falla, muestra el mensaje de error con botón de reintentar', () => {
    fixture.detectChanges()
    httpMock.expectOne(`${environment.apiUrl}/dashboard`).flush('error', { status: 500, statusText: 'Server Error' })
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.alert-danger')).not.toBeNull()

    const botonReintentar = fixture.nativeElement.querySelector('.alert-danger button')
    botonReintentar.click()
    httpMock.expectOne(`${environment.apiUrl}/dashboard`).flush(respuestaPersonal)
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.alert-danger')).toBeNull()
    expect(fixture.nativeElement.querySelector('app-seccion-dashboard')).not.toBeNull()
  })
})
