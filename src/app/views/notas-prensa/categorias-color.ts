// Color propio por categoría de WordPress, para poder distinguirlas de un
// vistazo en la tabla (antes todas eran del mismo azul).
//
// Se usan las parejas *-subtle del theme en vez de colores fijos: así los
// badges siguen al skin activo (retro, modern, etc.) en lugar de pelearse
// con su paleta. Son 9 categorías y el theme trae 8 parejas, así que la
// novena cae en una neutra propia del sistema de color de Bootstrap 5.3.

const CLASES_POR_CATEGORIA: Record<string, string> = {
  politica: 'bg-primary-subtle text-primary',
  economia: 'bg-success-subtle text-success',
  sociedad: 'bg-info-subtle text-info',
  policial: 'bg-danger-subtle text-danger',
  deportes: 'bg-warning-subtle text-warning',
  cultura: 'bg-purple-subtle text-purple',
  entretenimiento: 'bg-secondary-subtle text-secondary',
  mundo: 'bg-dark-subtle text-dark',
  tecnologia: 'bg-body-secondary text-body-emphasis',
}

const CLASE_POR_DEFECTO = 'bg-light text-muted'

// Una categoría que el front no conozca (el backend puede sumar una sin que
// esta tabla se entere) no rompe: cae a un badge neutro.
export function categoriaBadgeClass(slug: string): string {
  return CLASES_POR_CATEGORIA[slug] ?? CLASE_POR_DEFECTO
}
