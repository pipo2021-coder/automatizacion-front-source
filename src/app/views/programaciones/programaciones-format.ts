import { ItemProgramado } from '@/app/types'
import { aIsoLaPaz, claveDiaLaPaz, diaDeSemana, sumarDias } from '@/app/core/programacion/zona-horaria'

export function lunesDe(clave: string): string {
  return sumarDias(clave, -((diaDeSemana(clave) + 6) % 7))
}

export function semana(lunes: string): string[] {
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))
}

export interface GrillaMes {
  mes: string
  dias: string[]
  desde: string
  hasta: string
}

// Semanas completas (lunes a domingo) que tocan el mes de `clave`. El rango
// cabe siempre en 42 días, lejos del máximo de 62 del endpoint, y contiene
// entera cualquier semana cuyo lunes caiga en el mes.
export function grillaMes(clave: string): GrillaMes {
  const mes = clave.slice(0, 7)
  const primero = `${mes}-01`
  let ultimo = primero
  while (sumarDias(ultimo, 1).slice(0, 7) === mes) ultimo = sumarDias(ultimo, 1)
  const inicio = lunesDe(primero)
  const finExclusivo = sumarDias(lunesDe(ultimo), 7)
  const dias: string[] = []
  for (let d = inicio; d !== finExclusivo; d = sumarDias(d, 1)) dias.push(d)
  return { mes, dias, desde: aIsoLaPaz(inicio, '00:00'), hasta: aIsoLaPaz(finExclusivo, '00:00') }
}

export interface GrupoProgramado {
  programacionId: string
  tipo: ItemProgramado['tipo']
  padreId: string
  titulo: string
  items: ItemProgramado[]
  desde: string
  hasta: string
}

export function agruparDia(items: ItemProgramado[], clave: string): GrupoProgramado[] {
  const delDia = items.filter((i) => claveDiaLaPaz(i.programadoPara) === clave)
  const porGrupo = new Map<string, ItemProgramado[]>()
  for (const i of delDia) porGrupo.set(i.programacionId, [...(porGrupo.get(i.programacionId) ?? []), i])

  return [...porGrupo.entries()]
    .map(([programacionId, lista]) => {
      const ordenados = [...lista].sort((a, b) => Date.parse(a.programadoPara) - Date.parse(b.programadoPara))
      const primero = ordenados[0]
      return {
        programacionId,
        tipo: primero.tipo,
        padreId: primero.padreId,
        titulo: primero.titulo,
        items: ordenados,
        desde: primero.programadoPara,
        hasta: ordenados[ordenados.length - 1].programadoPara,
      }
    })
    .sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde))
}

export function diasConProgramadas(items: ItemProgramado[]): Set<string> {
  return new Set(items.map((i) => claveDiaLaPaz(i.programadoPara)))
}

export function rutaPadre(item: Pick<ItemProgramado, 'tipo' | 'padreId'>): string[] {
  if (item.tipo === 'meta') return ['/trabajos', item.padreId, 'publicar']
  if (item.tipo === 'nota_prensa') return ['/notas-prensa', item.padreId]
  return ['/columnas', item.padreId]
}

const ETIQUETA_TIPO: Record<ItemProgramado['tipo'], string> = { meta: 'Meta', nota_prensa: 'Nota de prensa', columna: 'Columna' }
const ICONO_TIPO: Record<ItemProgramado['tipo'], string> = { meta: 'clapperboard', nota_prensa: 'newspaper', columna: 'pen-line' }
const ETIQUETA_PLATAFORMA: Record<ItemProgramado['plataforma'], string> = { facebook: 'Facebook', instagram: 'Instagram', wordpress: 'WordPress' }

export const etiquetaTipo = (t: ItemProgramado['tipo']) => ETIQUETA_TIPO[t]
export const iconoTipo = (t: ItemProgramado['tipo']) => ICONO_TIPO[t]
export const etiquetaPlataforma = (p: ItemProgramado['plataforma']) => ETIQUETA_PLATAFORMA[p]
