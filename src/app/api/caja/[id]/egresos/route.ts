import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db/mongoose'
import CashRegister from '@/models/CashRegister'
import { auth } from '@/lib/auth'

// Egreso de caja: plata que sale de la caja durante el día.
// Solo baja el efectivo esperado del arqueo. NO es un gasto: no toca gastos
// fijos/variables ni el punto de equilibrio.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 })
    }

    await connectDB()
    const { id } = await params
    const body = await req.json()

    const monto = Math.round(Number(body.monto) * 100) / 100
    const motivo = String(body.motivo ?? '').trim()

    if (!Number.isFinite(monto) || monto <= 0) {
      return NextResponse.json({ ok: false, error: 'Ingresá un monto válido' }, { status: 400 })
    }
    if (!motivo) {
      return NextResponse.json({ ok: false, error: 'Escribí el motivo (ej: pago flete)' }, { status: 400 })
    }

    const caja = await CashRegister.findOneAndUpdate(
      { _id: id, estado: 'abierta' },
      { $push: { egresos: { monto, motivo, usuario: session.user?.nombre ?? '', hora: new Date() } } },
      { returnDocument: 'after' }
    )
    if (!caja) {
      return NextResponse.json({ ok: false, error: 'La caja no está abierta' }, { status: 400 })
    }

    return NextResponse.json({ ok: true, data: caja, mensaje: 'Salida de caja registrada' }, { status: 201 })
  } catch (error) {
    console.error('POST /api/caja/[id]/egresos', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}
