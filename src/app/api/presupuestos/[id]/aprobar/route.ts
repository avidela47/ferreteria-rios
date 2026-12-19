import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db/mongoose'
import QuoteRequest from '@/models/QuoteRequest'
import Purchase from '@/models/Purchase'
import Product from '@/models/Product'
import { esAdmin } from '@/lib/permisos'

// Aprueba un pedido de presupuesto y genera la orden de compra (en borrador).
// El stock NO se toca acá: se suma cuando la compra se marca como recibida.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await esAdmin())) {
      return NextResponse.json({ ok: false, error: 'No tenés permiso para esta acción' }, { status: 403 })
    }

    await connectDB()
    const { id } = await params
    const body = await req.json().catch(function () { return {} })
    const precios: unknown[] = Array.isArray(body.precios) ? body.precios : []

    const presupuesto = await QuoteRequest.findById(id)
    if (!presupuesto) {
      return NextResponse.json({ ok: false, error: 'Pedido no encontrado' }, { status: 404 })
    }
    if (presupuesto.estado === 'aprobado') {
      return NextResponse.json(
        { ok: false, error: 'Este pedido ya fue aprobado', compra: presupuesto.compra },
        { status: 400 }
      )
    }
    if (!presupuesto.items || presupuesto.items.length === 0) {
      return NextResponse.json({ ok: false, error: 'El pedido no tiene productos' }, { status: 400 })
    }

    // Armar los ítems de la compra. Los productos de stock se vinculan por código.
    const items = []
    let total = 0
    for (let i = 0; i < presupuesto.items.length; i++) {
      const it = presupuesto.items[i]
      const precio = Number(precios[i] ?? 0)
      if (!Number.isFinite(precio) || precio < 0) {
        return NextResponse.json(
          { ok: false, error: 'Precio inválido para "' + it.descripcion + '"' },
          { status: 400 }
        )
      }

      let producto = null
      if (!it.nuevo && it.codigo) {
        producto = await Product.findOne({ codigo: it.codigo, activo: true }).select('_id nombre')
      }

      const subtotal = precio * it.cantidad
      total += subtotal
      items.push({
        producto: producto ? producto._id : null,
        codigo: it.codigo || '',
        nombre: producto ? producto.nombre : it.descripcion,
        cantidad: it.cantidad,
        precioCosto: precio,
        subtotal,
        nuevo: !producto,
      })
    }

    // Marcar como aprobado de forma atómica para evitar compras duplicadas por doble clic
    const marcado = await QuoteRequest.findOneAndUpdate(
      { _id: id, estado: { $ne: 'aprobado' } },
      { $set: { estado: 'aprobado', aprobadoAt: new Date() } },
      { new: true }
    )
    if (!marcado) {
      return NextResponse.json({ ok: false, error: 'Este pedido ya fue aprobado' }, { status: 400 })
    }

    try {
      const ultima = await Purchase.findOne().sort({ numero: -1 })
      const numero = ultima ? ultima.numero + 1 : 1

      const nota = ('Generada desde presupuesto #' + presupuesto.numero +
        (presupuesto.nota ? ' — ' + presupuesto.nota : ''))

      const compra = await Purchase.create({
        numero,
        proveedor: presupuesto.proveedor,
        items,
        total,
        estado: 'borrador',
        nota,
      })

      await QuoteRequest.findByIdAndUpdate(id, { $set: { compra: compra._id } })

      return NextResponse.json(
        { ok: true, data: { presupuesto: id, compra: compra._id }, mensaje: 'Presupuesto aprobado — orden de compra OC #' + numero + ' creada' },
        { status: 201 }
      )
    } catch (err) {
      // Si falla la creación de la compra, el presupuesto vuelve a pendiente
      await QuoteRequest.findByIdAndUpdate(id, { $set: { estado: 'pendiente', aprobadoAt: null } })
      throw err
    }
  } catch (error) {
    console.error('POST /api/presupuestos/[id]/aprobar', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}
