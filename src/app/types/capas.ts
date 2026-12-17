// Editor de línea gráfica por capas (fase 3). Espeja EXACTO
// `render-service/src/render/capas/capa.types.ts` del backend — los nombres
// de campo salen copiados de `docs/brief-editor-linea-grafica-frontend.md`
// (sección 4), no parafraseados. Toda coordenada (x/y/w/h, tamano) va en
// CANÓNICAS: el lienzo de referencia del formato, no píxeles de pantalla
// (ver `views/admin/linea-grafica-editor/escala.ts`, que es lo único que
// convierte entre los dos sistemas).
//
// Las fechas llegan por HTTP ya serializadas a string (mismo criterio que el
// resto de `types/index.ts`, p. ej. `Trabajo.createdAt`), aunque del lado
// del backend el campo sea `Date`.

export const FORMATOS_CAPAS = [
  'vertical',
  'horizontal',
  'square',
  'vertical_foto',
  'ventana_horizontal',
  'ventana_square',
  'ventana_foto',
] as const

// Los 7 `:formato` que acepta cada ruta de la sección 5 del brief.
export type FormatoCapas = (typeof FORMATOS_CAPAS)[number]

export type TipoCapa = 'imagen' | 'forma' | 'texto_fijo' | 'contenido' | 'titulo' | 'bajada' | 'chip'

export type ZonaAnchor = 'arriba' | 'abajo'
export type ZonaAlign = 'izquierda' | 'centro' | 'derecha'
export type PlacaTipo = 'ninguna' | 'caja' | 'pildora'
export type ChipAnclaje = 'fija' | 'derecha'

export type Efectos = {
  sombra?: {
    dx: number
    dy: number
    desenfoque: number
    color: string
    alfa: number
  }
  desenfoque?: number
}

// Comunes a las 7 — brief §4. `efectos` solo es válido en capas gráficas: el
// backend rechaza con 400 una capa de texto que lo traiga (drawtext no las
// sabe dibujar), así que el tipado no lo ofrece en `ZonaTextoComun` ni en
// `CapaContenido`.
export type CapaBase = {
  id: string // solo [A-Za-z0-9_-] — el backend rechaza cualquier otro carácter con 400
  nombre: string
  visible: boolean
  bloqueada: boolean
  x: number
  y: number
  w: number
  h: number
  opacidad?: number
  rotacion?: number
}

export type CapaImagen = CapaBase & {
  tipo: 'imagen'
  archivo: string
  // x/y/w/h POSICIONAN y ESCALAN el arte — nunca lo recortan. Ver brief §2.2:
  // resvg panica (abort nativo, no excepción atrapable) al recortar ciertos
  // trazos reales, así que el recorte está desactivado a propósito para toda
  // pieza .svg. El editor NO dibuja marco de recorte alrededor de esta capa.
  ajuste: 'contener' | 'estirar'
  efectos?: Efectos
}

export type Relleno =
  | { modo: 'solido'; color: string; alfa?: number }
  | { modo: 'degradado'; angulo: number; stops: { offset: number; color: string; alfa?: number }[] }

export type CapaForma = CapaBase & {
  tipo: 'forma'
  relleno: Relleno
  radio?: number
  efectos?: Efectos
}

export type CapaTextoFijo = CapaBase & {
  tipo: 'texto_fijo'
  texto: string
  fuente: string
  tamano: number
  color: string
  align: ZonaAlign
  efectos?: Efectos
}

export type CapaContenido = CapaBase & {
  tipo: 'contenido'
  // 'contener' = scale+pad (lienzo completo); 'cubrir' = scale+crop (ventana).
  ajuste: 'contener' | 'cubrir'
}

// Comparten titulo/bajada/chip (brief §4, "Zonas de texto"). Sin `efectos`:
// el camino de drawtext no los dibuja y el backend lo rechaza con 400.
export type ZonaTextoComun = {
  fuente: string
  tamano: number
  color: string
  lineas?: number
  interlineado?: number
  anchor: ZonaAnchor
  align: ZonaAlign
  placa?: PlacaTipo
  placa_color?: string
  placa_alfa?: number
  placa_pad?: number
  placa_alto?: number
  halo?: boolean
  halo_color?: string
  halo_radio?: number
}

export type CapaTitulo = CapaBase &
  ZonaTextoComun & {
    tipo: 'titulo'
  }

export type CapaBajada = CapaBase &
  ZonaTextoComun & {
    tipo: 'bajada'
  }

export type CapaChip = CapaBase &
  ZonaTextoComun & {
    tipo: 'chip'
    pad_x?: number
    // Un color (string) — sin relación con `Relleno` de CapaForma (objeto
    // sólido/degradado). Renombrado desde `relleno` del lado del backend a
    // propósito, mismo motivo acá: mismo nombre en dos tipos de capa
    // distintos confunde a quien arma el panel de propiedades (Task 5).
    relleno_color?: string
    radio?: number
    cola?: boolean
    anclaje?: ChipAnclaje
    margen?: number
    // Separado de `w` a propósito: `w` es la caja que edita el editor,
    // `max_width` es el techo que ve el render y solo existe si estaba
    // configurado (si no, el backend deriva un fallback del ancho del lienzo).
    max_width?: number
  }

export type CapaGrafica = CapaImagen | CapaForma | CapaTextoFijo
export type CapaTexto = CapaTitulo | CapaBajada | CapaChip
export type Capa = CapaGrafica | CapaContenido | CapaTexto

// GET /paginas/:id/linea-grafica/:formato (brief §5).
export type DocumentoCapas = {
  capas: Capa[]
  canonical_width: number
  canonical_height: number
  // Presente desde el primer PUT exitoso. Mientras exista, el `.zip` de
  // línea gráfica deja de rearmar este formato (brief §2.3) — el editor lo
  // muestra como "editado a mano el …".
  capas_editadas_en?: string
}

// PUT /paginas/:id/linea-grafica/:formato — la respuesta no repite
// canonical_width/height (no cambian al guardar), a diferencia de GET.
export type ResultadoGuardarCapas = {
  capas: Capa[]
  capas_editadas_en: string
}

// POST /paginas/:id/linea-grafica/:formato/medir — §3 del brief: el editor
// DIBUJA estas líneas, nunca calcula el corte de texto por su cuenta.
export type ResultadoMedicion = {
  lineas: string[]
  fontSizePx: number
}

// POST /paginas/:id/linea-grafica/:formato/preview — body, todo opcional.
export type DatosPreviewCapas = {
  titular?: string
  bajada?: string
  categoria?: string
}

// GET /paginas/:id/fuentes — la biblioteca de fuentes del servidor
// (`assets/_fuentes-google/`). `familia` sale leída del propio archivo, no del
// nombre. NO hay endpoint para subir una fuente propia: la única vía sigue
// siendo el `.zip` de línea gráfica.
//
// La negrita y la cursiva del render salen del ARCHIVO de fuente
// (`Oswald-bold.ttf`), no de un flag: `drawtext` de FFmpeg dibuja el .ttf que
// se le da y no sintetiza estilos. Por eso elegir fuente ES elegir el peso.
export type Fuente = {
  ruta: string
  familia: string
  // Del propio archivo (opentype.js): subfamilia = name ID 2/17 ("Bold",
  // "Italic"...), peso = OS/2 usWeightClass, italica = fsSelection & 1.
  // Contrato: docs/backend-request-capa-texto-y-fuentes.md §A1.
  subfamilia: string
  peso: number
  italica: boolean
  tamano_bytes: number
}

// Piezas de la biblioteca (POST/GET/DELETE /paginas/:id/piezas*).
export type Pieza = {
  id: string
  archivo: string
  nombre_original: string
  ancho?: number
  alto?: number
  bytes: number
}
