// Listado de productos para revisar el precio de venta.
// "Margen" es el mismo de Stock: ganancia sobre el costo.
//
// El margen guardado en cada producto no siempre es el real: hasta diciembre de 2026, recibir
// una compra cambiaba el costo sin recalcularlo. Por eso acá se calcula siempre con el costo y
// el precio actuales, y la diferencia con el guardado delata a los que quedaron atrasados.

export interface ProductoMargen {
  _id: string
  codigo: string
  nombre: string
  cantidad: number
  unidad: string
  precioCosto: number
  precioVenta: number
  margenGuardado: number
}

export type MotivoMargen = 'sin_precio' | 'perdida' | 'cero' | 'atrasado' | 'bajo' | 'sin_costo'

export interface LineaMargen extends ProductoMargen {
  motivo: MotivoMargen
  /** null si no hay costo cargado */
  margenReal: number | null
  /** Precio que recupera el margen guardado; null si no hay uno que recuperar */
  precioSugerido: number | null
}

export const MARGEN_MINIMO_INICIAL = 30

/** Puntos de margen de diferencia que se toman como redondeo */
const TOLERANCIA = 1

/** De más a menos urgente */
const ORDEN: MotivoMargen[] = ['sin_precio', 'perdida', 'cero', 'atrasado', 'bajo', 'sin_costo']

export function revisarMargen(p: ProductoMargen, minimo: number): LineaMargen | null {
  if (!(p.precioCosto > 0)) {
    return { ...p, motivo: p.precioVenta > 0 ? 'sin_costo' : 'sin_precio', margenReal: null, precioSugerido: null }
  }

  const margenReal = ((p.precioVenta - p.precioCosto) / p.precioCosto) * 100
  const atrasado = p.margenGuardado > margenReal + TOLERANCIA
  const precioSugerido = atrasado && p.margenGuardado > 0
    ? Math.round(p.precioCosto * (1 + p.margenGuardado / 100))
    : null

  let motivo: MotivoMargen
  if (!(p.precioVenta > 0)) motivo = 'sin_precio'
  else if (p.precioVenta < p.precioCosto) motivo = 'perdida'
  else if (p.precioVenta === p.precioCosto) motivo = 'cero'
  else if (atrasado) motivo = 'atrasado'
  else if (margenReal < minimo) motivo = 'bajo'
  else return null

  return { ...p, motivo, margenReal, precioSugerido }
}

/** Primero lo más urgente; dentro de cada motivo, lo que tiene stock y el margen más chico */
export function listarMargenes(productos: ProductoMargen[], minimo: number): LineaMargen[] {
  const lineas: LineaMargen[] = []
  for (const p of productos) {
    const l = revisarMargen(p, minimo)
    if (l) lineas.push(l)
  }
  return lineas.sort(function (a, b) {
    return (
      ORDEN.indexOf(a.motivo) - ORDEN.indexOf(b.motivo) ||
      Number(b.cantidad > 0) - Number(a.cantidad > 0) ||
      (a.margenReal ?? 0) - (b.margenReal ?? 0) ||
      a.nombre.localeCompare(b.nombre)
    )
  })
}
