// Lista blanca EXACTA del backend (brief sección 3): todo lo demás el
// servidor lo descarta en silencio, sin error. Si el servidor lo va a
// descartar, el editor no lo ofrece ni lo deja pegar.
//
// `table` está deliberadamente afuera: ninguno de los 22 temas la estila, así
// que se publicaría con los defaults del navegador, ilegible en modo oscuro.
const PERMITIDOS = new Set(['P', 'H2', 'H3', 'STRONG', 'EM', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'BR'])

// Se renombran en vez de desenvolverse: son el mismo formato con otro nombre.
const EQUIVALENCIAS: Record<string, string> = { B: 'STRONG', I: 'EM' }

// Estos no se desenvuelven: su texto NO es contenido. Dejarlo volcaría el
// código fuente del script o del CSS dentro de la columna.
const DESCARTAR_CON_CONTENIDO = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'NOSCRIPT', 'OBJECT', 'EMBED', 'TEMPLATE'])

/**
 * Filtra HTML arbitrario (pegado) a la lista blanca del backend.
 *
 * Las etiquetas no permitidas se DESENVUELVEN (se pierde la etiqueta, se
 * conserva el texto) en vez de borrarse: pegar desde Word o desde un sitio
 * arranca envuelto en `div`/`span`, y borrar el nodo entero perdería la
 * columna completa.
 */
export function limpiarHtmlPegado(html: string): string {
  if (!html) return ''

  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  limpiarHijos(doc.body)
  normalizarEspacios(doc.body)
  return doc.body.innerHTML
}

/**
 * Convierte los espacios duros (U+00A0, `&nbsp;`) en espacios normales.
 *
 * Word, Google Docs y los PDF pegan TODOS sus espacios como `&nbsp;`, y un
 * `&nbsp;` no es un punto donde el navegador pueda cortar la línea: el
 * párrafo entero se comporta como una sola palabra gigante y se desborda
 * fuera de su caja. Pasó de verdad: una columna publicada quedó con 832
 * espacios duros y 0 normales, y el texto salía del ancho de lectura en los
 * 22 sitios a la vez (el `<p>` medía 672 px y su contenido 4063 px).
 */
export function normalizarEspacios(raiz: Element): void {
  const recorrido = raiz.ownerDocument.createTreeWalker(raiz, NodeFilter.SHOW_TEXT)
  let nodo = recorrido.nextNode()
  while (nodo) {
    if (nodo.nodeValue?.includes('\u00a0')) {
      nodo.nodeValue = nodo.nodeValue.replace(/\u00a0/g, ' ')
    }
    nodo = recorrido.nextNode()
  }
}

/** Igual que `normalizarEspacios`, pero sobre una cadena de HTML. */
export function normalizarEspaciosHtml(html: string): string {
  if (!html.includes('\u00a0') && !html.includes('&nbsp;')) return html

  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  normalizarEspacios(doc.body)
  return doc.body.innerHTML
}

function limpiarHijos(padre: Element): void {
  for (const hijo of Array.from(padre.children)) {
    const etiqueta = hijo.tagName.toUpperCase()

    if (DESCARTAR_CON_CONTENIDO.has(etiqueta)) {
      hijo.remove()
      continue
    }

    // De adentro hacia afuera: los hijos ya están limpios cuando se decide
    // qué hacer con el padre.
    limpiarHijos(hijo)

    const normalizada = EQUIVALENCIAS[etiqueta] ?? etiqueta
    if (!PERMITIDOS.has(normalizada)) {
      desenvolver(hijo)
      continue
    }

    for (const atributo of Array.from(hijo.attributes)) {
      const esHrefUsable = normalizada === 'A' && atributo.name === 'href' && esUrlSegura(atributo.value)
      if (!esHrefUsable) hijo.removeAttribute(atributo.name)
    }

    // Un enlace sin destino usable es texto, no enlace.
    if (normalizada === 'A' && !hijo.getAttribute('href')) {
      desenvolver(hijo)
      continue
    }

    if (normalizada !== etiqueta) renombrar(hijo, normalizada)
  }
}

function esUrlSegura(href: string): boolean {
  const limpio = href.trim().toLowerCase()
  return limpio.startsWith('http://') || limpio.startsWith('https://')
}

function desenvolver(el: Element): void {
  const padre = el.parentNode
  if (!padre) return
  while (el.firstChild) padre.insertBefore(el.firstChild, el)
  el.remove()
}

function renombrar(el: Element, etiqueta: string): void {
  const nuevo = el.ownerDocument.createElement(etiqueta)
  while (el.firstChild) nuevo.appendChild(el.firstChild)
  el.replaceWith(nuevo)
}
