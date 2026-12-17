import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Subject } from 'rxjs'
import { GoogleAuthService } from '@core/services/google-auth.service'
import { GoogleSigninButton } from './google-signin-button'

describe('GoogleSigninButton', () => {
  let fixture: ComponentFixture<GoogleSigninButton>
  let component: GoogleSigninButton
  let credencialSubject: Subject<string>
  let renderButtonSpy: jasmine.Spy

  beforeEach(async () => {
    credencialSubject = new Subject<string>()
    renderButtonSpy = jasmine.createSpy('renderButton').and.returnValue(credencialSubject.asObservable())

    await TestBed.configureTestingModule({
      imports: [GoogleSigninButton],
      providers: [{ provide: GoogleAuthService, useValue: { renderButton: renderButtonSpy } }],
    }).compileComponents()

    fixture = TestBed.createComponent(GoogleSigninButton)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('llama a GoogleAuthService.renderButton() con el elemento nativo del contenedor', () => {
    expect(renderButtonSpy).toHaveBeenCalledTimes(1)
    const contenedorPasado = renderButtonSpy.calls.mostRecent().args[0] as HTMLElement
    expect(contenedorPasado).toBe(fixture.nativeElement.querySelector('div'))
  })

  it('emite credential cuando el observable del servicio emite', () => {
    let recibido: string | undefined
    component.credential.subscribe((v) => (recibido = v))

    credencialSubject.next('id-token-de-google')

    expect(recibido).toBe('id-token-de-google')
  })

  it('se desuscribe en ngOnDestroy (verifica desuscripción real del Observable interno)', () => {
    // Antes de destruir, el componente ya debería estar suscrito al observable de renderButton
    expect(credencialSubject.observed).toBe(true)

    // Destruir el componente llama a ngOnDestroy, que debe desuscribirse
    fixture.destroy()

    // Después de destruir, no debe haber ningún subscriber activo en credencialSubject
    expect(credencialSubject.observed).toBe(false)
  })
})
