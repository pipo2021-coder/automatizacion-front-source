import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import {
  Capa,
  DatosPreviewCapas,
  Fuente,
  DocumentoCapas,
  FormatoCapas,
  Pieza,
  ResultadoGuardarCapas,
  ResultadoMedicion,
} from '@/app/types'
import { Observable } from 'rxjs'

/**
 * Editor de línea gráfica por capas (fase 3, brief sección 5). Los 9
 * endpoints viven bajo `orchestrator` como proxy admin-only de
 * `render-service` — acá no hay lógica de negocio, es transporte puro: la
 * validación de la pila de capas la hace el backend y sus errores (400 con
 * el motivo real, 409 en piezas en uso) suben tal cual al componente.
 */
@Injectable({
  providedIn: 'root',
})
export class CapasService {
  constructor(private http: HttpClient) {}

  obtener(paginaId: string, formato: FormatoCapas): Observable<DocumentoCapas> {
    return this.http.get<DocumentoCapas>(`${environment.apiUrl}/paginas/${paginaId}/linea-grafica/${formato}`)
  }

  // Manda la pila COMPLETA (no un parche) — mismo criterio que el módulo de
  // administración de línea gráfica del lado del backend. Un PUT exitoso
  // sella `capas_editadas_en`: desde ese momento el .zip de esa página deja
  // de rearmar este formato (brief §2.3).
  guardar(paginaId: string, formato: FormatoCapas, capas: Capa[]): Observable<ResultadoGuardarCapas> {
    return this.http.put<ResultadoGuardarCapas>(`${environment.apiUrl}/paginas/${paginaId}/linea-grafica/${formato}`, {
      capas,
    })
  }

  // Arranca `formato` reescalando las capas de `origen` a su propio lienzo
  // canónico. Útil para "tengo el vertical listo, armame el cuadrado".
  copiarDesde(paginaId: string, formato: FormatoCapas, origen: FormatoCapas): Observable<DocumentoCapas> {
    return this.http.post<DocumentoCapas>(
      `${environment.apiUrl}/paginas/${paginaId}/linea-grafica/${formato}/copiar-desde/${origen}`,
      undefined,
    )
  }

  // Regla que no se puede romper (brief §3): el editor DIBUJA las líneas que
  // devuelve esto, nunca las calcula por su cuenta — el navegador no puede
  // reproducir exacto el wrap+achique de `drawtext`. `fontSizePx` puede venir
  // más chico que `tamano`: el backend achica la fuente cuando el texto no
  // entra en su presupuesto de altura.
  medir(paginaId: string, formato: FormatoCapas, capaId: string, texto: string): Observable<ResultadoMedicion> {
    return this.http.post<ResultadoMedicion>(`${environment.apiUrl}/paginas/${paginaId}/linea-grafica/${formato}/medir`, {
      capaId,
      texto,
    })
  }

  // Render real (capas → resvg → FFmpeg) sobre una imagen de muestra —
  // binario, `responseType: 'blob'`. El Blob que devuelve HttpClient con
  // este responseType ya trae el Content-Type real del response en
  // `blob.type`: NO reconstruir un Blob nuevo con un tipo fijo tipo
  // `new Blob([...], { type: 'image/png' })` en el consumidor — anunciar
  // `image/png` a ciegas es exactamente el bug que el backend cometió y tuvo
  // que arreglar (el formato depende de la extensión de la muestra de cada
  // página, no siempre es PNG).
  preview(paginaId: string, formato: FormatoCapas, datos: DatosPreviewCapas = {}): Observable<Blob> {
    return this.http.post(`${environment.apiUrl}/paginas/${paginaId}/linea-grafica/${formato}/preview`, datos, {
      responseType: 'blob',
    })
  }

  // Multipart. El campo va SIEMPRE como 'pieza' — mandarlo como 'archivo' (el
  // nombre que sí usa `subirLineaGrafica` de PaginasService, para el .zip
  // completo) da 400 "Debe adjuntar un archivo de pieza". Son dos endpoints
  // distintos con dos contratos distintos, a propósito.
  subirPieza(paginaId: string, archivo: File): Observable<Pieza> {
    const formData = new FormData()
    formData.append('pieza', archivo)
    return this.http.post<Pieza>(`${environment.apiUrl}/paginas/${paginaId}/piezas`, formData)
  }

  // El binario del `archivo` de CUALQUIER capa, venga de la biblioteca de
  // piezas o de los artboards del `.zip`. Existe porque `urlArchivoPieza`
  // resuelve por uuid dentro de `assets/_piezas/<paginaId>/`, y las capas
  // `imagen` de una página armada con `.zip` apuntan afuera de ahí
  // (`assets/<Página>/FONDO VERTICAL.svg`): sin esta ruta el editor dibujaba
  // el fondo y el logo como cajas vacías.
  //
  // 400 si la capa existe pero no tiene arte (una de texto, o `contenido`),
  // 404 si no existe o su ruta cae fuera del volumen compartido. Mismo
  // `responseType: 'blob'` que el resto de los binarios — nunca asumir el
  // Content-Type.
  archivoDeCapa(paginaId: string, formato: FormatoCapas, capaId: string): Observable<Blob> {
    return this.http.get(
      `${environment.apiUrl}/paginas/${paginaId}/linea-grafica/${formato}/capas/${capaId}/archivo`,
      { responseType: 'blob' },
    )
  }

  // La biblioteca de fuentes del servidor. Es lo que hace elegible el PESO de
  // un texto: el render dibuja el archivo .ttf que se le pasa y no sintetiza
  // negrita ni cursiva, así que "poner en negrita" es elegir el archivo bold.
  listarFuentes(paginaId: string): Observable<Fuente[]> {
    return this.http.get<Fuente[]>(`${environment.apiUrl}/paginas/${paginaId}/fuentes`)
  }

  // El binario de una fuente de la biblioteca. Es lo que permite que el
  // lienzo dibuje el texto con la tipografía REAL: se registra con la API
  // `FontFace` del navegador. Sin esto el editor pinta todo con la fuente de
  // la app y cambiar de tipografía no se ve.
  archivoFuente(paginaId: string, ruta: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/paginas/${paginaId}/fuentes/archivo`, {
      params: { ruta },
      responseType: 'blob',
    })
  }

  // Sube una fuente a la biblioteca. Es GLOBAL: la ruta no lleva `:id` de
  // página (`/paginas/fuentes`, no `/paginas/:id/fuentes`), y lo que se sube
  // queda disponible para todos los medios.
  //
  // El campo va como 'fuente'. 400 si el archivo no se puede parsear como
  // fuente (se valida parseando, no por la extensión); 409 si ya existe una
  // con el mismo contenido, y el mensaje la nombra.
  subirFuente(archivo: File): Observable<Fuente> {
    const formData = new FormData()
    formData.append('fuente', archivo)
    return this.http.post<Fuente>(`${environment.apiUrl}/paginas/fuentes`, formData)
  }

  // 409 si alguna capa de cualquier página la usa — el mensaje lista los
  // medios y es accionable, se muestra tal cual. 404 si el id no es de una
  // fuente subida: las curadas y las propias de una página no tienen `id` y
  // no se borran por API.
  borrarFuente(fuenteId: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/paginas/fuentes/${fuenteId}`)
  }

  listarPiezas(paginaId: string): Observable<Pieza[]> {
    return this.http.get<Pieza[]>(`${environment.apiUrl}/paginas/${paginaId}/piezas`)
  }

  // 409 si alguna capa de cualquier formato todavía la referencia — el
  // mensaje dice cuál, y es accionable: mostrarlo tal cual.
  borrarPieza(paginaId: string, piezaId: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/paginas/${paginaId}/piezas/${piezaId}`)
  }

  // El binario de la pieza (lo que dibuja el lienzo para una capa `imagen`),
  // autenticado — a diferencia de un logo/franja servido por URL pública,
  // este endpoint exige el mismo Bearer que el resto del editor, así que no
  // es una URL navegable de un <img src> directo. Mismo patrón que
  // `ColumnistasService.foto()`: blob + `URL.createObjectURL` del lado del
  // componente. `responseType: 'blob'` por la misma razón que `preview` —
  // nunca asumir el Content-Type.
  urlArchivoPieza(paginaId: string, piezaId: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/paginas/${paginaId}/piezas/${piezaId}/archivo`, {
      responseType: 'blob',
    })
  }
}
