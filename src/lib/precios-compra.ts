// Revisión de precios de venta al recibir una compra.
// Ningún precio cambia solo: por cada producto que aumentó (o es nuevo) el usuario elige.
// "Margen" es el mismo de Stock: ganancia sobre el costo.

export interface ItemRecibido {
  itemId: string
  productoId: string | null
  codigo: string
  nombre: string
  cantidad: number
  costoNuevo: number
}

export interface ProductoActual {
  precioCosto: number
  precioVenta: number
}

export interface LineaPrecio {
  itemId: string
  codigo: string
  nombre: string
  cantidad: number
  nuevo: boolean
  costoAnterior: number | null
  costoNuevo: number
  precioActual: number | null
  /** Precio que conserva el margen anterior; null si no hay un margen que conservar */
  precioSugerido: number | null
}

export interface DecisionPrecio {
  itemId: string
  precioVenta: number
  /** Lo que se veía en pantalla al decidir, para detectar cambios hechos mientras tanto */
  costoAnterior: number | null
  precioActual: number | null
}

export interface RevisionPrecios {
  lineas: LineaPrecio[]
  /** Productos que bajaron de costo: conservan su precio */
  bajaron: number
}

/** Diferencias menores a medio centavo son redondeo, no un aumento */
const TOLERANCIA = 0.005

export function armarRevision(
  items: ItemRecibido[],
  productos: Map<string, ProductoActual>
): RevisionPrecios {
  // Si un producto está repetido en la orden, vale el último costo (es el que queda en Stock)
  const ultimoItem = new Map<string, string>()
  for (const i of items) if (i.productoId) ultimoItem.set(i.productoId, i.itemId)

  const lineas: LineaPrecio[] = []
  let bajaron = 0

  for (const i of items) {
    const base = {
      itemId: i.itemId,
      codigo: i.codigo,
      nombre: i.nombre,
      cantidad: i.cantidad,
      costoNuevo: i.costoNuevo,
    }

    if (!i.productoId) {
      lineas.push({ ...base, nuevo: true, costoAnterior: null, precioActual: null, precioSugerido: null })
      continue
    }

    const p = productos.get(i.productoId)
    if (!p || ultimoItem.get(i.productoId) !== i.itemId) continue

    if (i.costoNuevo < p.precioCosto - TOLERANCIA) bajaron++
    if (i.costoNuevo <= p.precioCosto + TOLERANCIA) continue

    const teniaMargen = p.precioCosto > 0 && p.precioVenta > p.precioCosto
    lineas.push({
      ...base,
      nuevo: false,
      costoAnterior: p.precioCosto,
      precioActual: p.precioVenta,
      precioSugerido: teniaMargen ? Math.round((i.costoNuevo * p.precioVenta) / p.precioCosto) : null,
    })
  }

  return { lineas, bajaron }
}

export type ResultadoDecisiones =
  | { ok: true; precios: Map<string, number> }
  | { ok: false; error: string }

/** Exige una decisión válida y vigente por cada línea. Devuelve el precio de venta por ítem. */
export function validarDecisiones(lineas: LineaPrecio[], recibidas: unknown): ResultadoDecisiones {
  const decisiones = new Map<string, DecisionPrecio>()
  if (Array.isArray(recibidas)) {
    for (const d of recibidas) {
      if (d && typeof d === 'object') decisiones.set(String(d.itemId), d as DecisionPrecio)
    }
  }

  const precios = new Map<string, number>()
  for (const l of lineas) {
    const d = decisiones.get(l.itemId)
    if (!d) {
      return { ok: false, error: 'Falta decidir el precio de "' + l.nombre + '". No se modificó nada.' }
    }
    if (d.costoAnterior !== l.costoAnterior || d.precioActual !== l.precioActual) {
      return { ok: false, error: '"' + l.nombre + '" cambió en Stock mientras revisabas. Volvé a revisar los precios. No se modificó nada.' }
    }
    if (typeof d.precioVenta !== 'number' || !Number.isFinite(d.precioVenta) || d.precioVenta <= 0) {
      return { ok: false, error: 'El precio de "' + l.nombre + '" tiene que ser mayor a 0. No se modificó nada.' }
    }
    precios.set(l.itemId, d.precioVenta)
  }
  return { ok: true, precios }
}
