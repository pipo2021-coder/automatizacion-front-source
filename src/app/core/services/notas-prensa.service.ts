import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { DestinoWordpress, NotaPrensa, NotaPrensaResumen } from '@/app/types'
import { Observable } from 'rxjs'
import { Ventana } from '@/app/core/programacion/ventana'

// Set fijo hardcodeado — no hay endpoint de categorías todavía (brief
// sección 2.2/4). Misma taxonomía en los 7 sitios WordPress ya configurados.
export const CATEGORIAS_WORDPRESS: Array<{ slug: string; label: string }> = [
  { slug: 'cultura', label: 'Cultura' },
  { slug: 'deportes', label: 'Deportes' },
  { slug: 'economia', label: 'Economía' },
  { slug: 'entretenimiento', label: 'Entretenimiento' },
  { slug: 'mundo', label: 'Mundo' },
  { slug: 'policial', label: 'Policial' },
  { slug: 'politica', label: 'Política' },
  { slug: 'sociedad', label: 'Sociedad' },
  { slug: 'tecnologia', label: 'Tecnología' },
]

@Injectable({
  providedIn: 'root',
})
export class NotasPrensaService {
  constructor(private http: HttpClient) {}

  // Las imágenes van todas bajo el campo `imagenes` (repetido), hasta 50 —
  // el backend las reparte round-robin entre las páginas elegidas. El campo
  // viejo `imagen` (una sola) sigue existiendo en el backend por
  // compatibilidad, pero acá ya no se usa.
  crear(
    titulo: string,
    cuerpo: string,
    categoriaSlug: string,
    paginasIds: string[],
    imagenes: File[],
    extracto?: string,
    // Módulo E (portadas): marca la nota para que entre al tablero con origen
    // 'fijada_flag'. El nombre del campo es `destacar_portada` — el DTO del
    // backend valida con whitelist y descarta en silencio cualquier otro.
    destacarPortada?: boolean,
    // Programación (brief §3.3): los dos campos van juntos o ninguno — uno
    // solo es un 400. Con ellos, los destinos nacen 'programado'.
    ventana?: Ventana,
    // Opcional aun marcando la nota: sin posición, el sistema le busca lugar.
    // Va después de `ventana` para no correr los argumentos ya existentes.
    posicionPortada?: number
  ): Observable<NotaPrensa> {
    const formData = new FormData()
    formData.append('titulo', titulo)
    formData.append('cuerpo', cuerpo)
    formData.append('categoria_slug', categoriaSlug)
    formData.append('paginas_ids', JSON.stringify(paginasIds))
    for (const imagen of imagenes) {
      formData.append('imagenes', imagen)
    }
    if (extracto !== undefined) formData.append('extracto', extracto)
    if (destacarPortada !== undefined) formData.append('destacar_portada', String(destacarPortada))
    if (ventana) {
      formData.append('programar_inicio', ventana.inicio)
      formData.append('programar_fin', ventana.fin)
    }
    if (posicionPortada !== undefined) formData.append('posicion_portada', String(posicionPortada))

    return this.http.post<NotaPrensa>(`${environment.apiUrl}/notas-prensa`, formData)
  }

  // El listado devuelve una proyección sin `cuerpo` (ver NotaPrensaResumen).
  listar(): Observable<NotaPrensaResumen[]> {
    return this.http.get<NotaPrensaResumen[]>(`${environment.apiUrl}/notas-prensa`)
  }

  obtener(id: string): Observable<{ nota: NotaPrensa; destinos: DestinoWordpress[] }> {
    return this.http.get<{ nota: NotaPrensa; destinos: DestinoWordpress[] }>(`${environment.apiUrl}/notas-prensa/${id}`)
  }

  // paginas_ids no es editable, no se manda acá (contrato 2.3). Solo se
  // agregan al FormData los campos presentes en `cambios` — el backend
  // conserva lo no enviado.
  //
  // Ojo con `imagenes`: si se manda aunque sea una, REEMPLAZA el pool
  // entero (no se suma al existente) y se re-reparte entre las páginas. Sin
  // el campo, las imágenes quedan intactas.
  //
  // Editar titulo/cuerpo/extracto borra las versiones IA ya generadas de
  // todos los destinos; la re-publicación las regenera desde el texto
  // nuevo. Cambiar solo categoria_slug no las toca.
  //
  // El 409 (destino publicando en este momento) sube tal cual al caller,
  // lo maneja la pantalla de detalle con el banner del mockup.
  actualizar(
    id: string,
    cambios: {
      titulo?: string
      cuerpo?: string
      categoria_slug?: string
      imagenes?: File[]
      extracto?: string
      destacar_portada?: boolean
      posicion_portada?: number
    }
  ): Observable<NotaPrensa> {
    const formData = new FormData()
    if (cambios.titulo !== undefined) formData.append('titulo', cambios.titulo)
    if (cambios.cuerpo !== undefined) formData.append('cuerpo', cambios.cuerpo)
    if (cambios.categoria_slug !== undefined) formData.append('categoria_slug', cambios.categoria_slug)
    if (cambios.extracto !== undefined) formData.append('extracto', cambios.extracto)
    if (cambios.destacar_portada !== undefined) formData.append('destacar_portada', String(cambios.destacar_portada))
    if (cambios.posicion_portada !== undefined) formData.append('posicion_portada', String(cambios.posicion_portada))
    for (const imagen of cambios.imagenes ?? []) {
      formData.append('imagenes', imagen)
    }

    return this.http.patch<NotaPrensa>(`${environment.apiUrl}/notas-prensa/${id}`, formData)
  }

  // Imagen de la nota servida por el backend con Authorization: Bearer (no
  // es una URL navegable: `imagenPath` es una ruta interna del servidor y
  // pedirla directo da 404). Se consume como Blob + objectURL, igual que el
  // resto de los binarios de la app.
  imagen(notaId: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/notas-prensa/${notaId}/imagen`, { responseType: 'blob' })
  }

  eliminar(id: string): Observable<{ resultadosPorPagina: Array<{ paginaId: string; borrado: boolean; error?: string }> }> {
    return this.http.delete<{ resultadosPorPagina: Array<{ paginaId: string; borrado: boolean; error?: string }> }>(
      `${environment.apiUrl}/notas-prensa/${id}`
    )
  }

  // Sirve tanto para un destino en 'error' como para republicar uno
  // 'despublicado' (el backend acepta ambos desde 2026-07-29).
  reintentar(notaId: string, destinoId: string): Observable<DestinoWordpress> {
    return this.http.post<DestinoWordpress>(`${environment.apiUrl}/notas-prensa/${notaId}/destinos/${destinoId}/reintentar`, {})
  }

  // Retira el post de UNA página: borra el post real en ese WordPress y,
  // solo si eso salió bien, deja el destino en 'despublicado' (republicable
  // con reintentar()). La nota y el resto de los destinos no se tocan.
  //
  // Errores: 409 si ese destino está publicando ahora, 400 si no estaba
  // publicado, 502 si WordPress falló al borrar (el destino queda intacto).
  despublicar(notaId: string, destinoId: string): Observable<DestinoWordpress> {
    return this.http.delete<DestinoWordpress>(`${environment.apiUrl}/notas-prensa/${notaId}/destinos/${destinoId}`)
  }

  // Reprograma los destinos que siguen en 'programado'.
  programar(id: string, ventana: Ventana): Observable<DestinoWordpress[]> {
    return this.http.post<DestinoWordpress[]>(`${environment.apiUrl}/notas-prensa/${id}/programar`, ventana)
  }

  // Los programados quedan 'despublicado' (re-publicables con reintentar()).
  cancelarProgramacion(id: string): Observable<DestinoWordpress[]> {
    return this.http.delete<DestinoWordpress[]>(`${environment.apiUrl}/notas-prensa/${id}/programacion`)
  }

  publicarAhora(notaId: string, destinoId: string): Observable<DestinoWordpress> {
    return this.http.post<DestinoWordpress>(`${environment.apiUrl}/notas-prensa/${notaId}/destinos/${destinoId}/publicar-ahora`, {})
  }
}
