import Product from '@/models/Product'
import { IPurchaseDocument } from '@/models/Purchase'
import { armarRevision, ProductoActual, RevisionPrecios } from '@/lib/precios-compra'

/** Compara los costos de la orden contra los que hay hoy en Stock */
export async function revisarPreciosDeCompra(
  compra: IPurchaseDocument
): Promise<RevisionPrecios & { productos: Map<string, ProductoActual> }> {
  const items = compra.items.map(function (item) {
    return {
      itemId: String(item._id),
      productoId: item.nuevo || !item.producto ? null : String(item.producto),
      codigo: item.codigo || '',
      nombre: item.nombre,
      cantidad: item.cantidad,
      costoNuevo: item.precioCosto,
    }
  })

  const ids = items.map(function (i) { return i.productoId }).filter(Boolean)
  const docs = await Product.find({ _id: { $in: ids } }).select('precioCosto precioVenta')
  const productos = new Map<string, ProductoActual>()
  for (const p of docs) {
    productos.set(String(p._id), { precioCosto: p.precioCosto, precioVenta: p.precioVenta })
  }

  return { ...armarRevision(items, productos), productos }
}
