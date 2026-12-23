import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db/mongoose'
import Purchase from '@/models/Purchase'
import { esAdmin } from '@/lib/permisos'
import { revisarPreciosDeCompra } from '@/lib/revision-compra'

// Productos de la orden que aumentaron o son nuevos, para decidir su precio antes de recibirla.
// Solo consulta: no modifica nada.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await esAdmin())) {
      return NextResponse.json({ ok: false, error: 'No tenés permiso para esta acción' }, { status: 403 })
    }

    await connectDB()
    const { id } = await params
    const compra = await Purchase.findById(id)
    if (!compra) {
      return NextResponse.json({ ok: false, error: 'Orden no encontrada' }, { status: 404 })
    }

    const { lineas, bajaron } = await revisarPreciosDeCompra(compra)
    return NextResponse.json({ ok: true, data: { lineas, bajaron } })
  } catch (error) {
    console.error('GET /api/compras/[id]/precios', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}
