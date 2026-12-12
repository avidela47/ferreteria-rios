import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db/mongoose'
import Expense from '@/models/Expense'
import CashRegister from '@/models/CashRegister'
import { esAdmin } from '@/lib/permisos'

export async function GET(req: NextRequest) {
  try {
    if (!(await esAdmin())) {
      return NextResponse.json({ ok: false, error: 'No tenés permiso para esta acción' }, { status: 403 })
    }

    await connectDB()

    const { searchParams } = new URL(req.url)
    const pagina = Number(searchParams.get('pagina') ?? 1)
    const limite = Number(searchParams.get('limite') ?? 20)
    const categoria = searchParams.get('categoria')
    const desde = searchParams.get('desde')
    const hasta = searchParams.get('hasta')
    const recurrente = searchParams.get('recurrente')

    const filtro: Record<string, unknown> = { activo: true }

    if (categoria) filtro.categoria = categoria
    if (recurrente !== null) filtro.recurrente = recurrente === 'true'

    if (desde || hasta) {
      filtro.fecha = {
        ...(desde ? { $gte: new Date(desde) } : {}),
        ...(hasta ? { $lte: new Date(hasta) } : {}),
      }
    }

    const total = await Expense.countDocuments(filtro)
    const gastos = await Expense.find(filtro)
      .sort({ fecha: -1 })
      .skip((pagina - 1) * limite)
      .limit(limite)

    return NextResponse.json({
      ok: true,
      data: gastos,
      total,
      pagina,
      totalPaginas: Math.ceil(total / limite),
    })
  } catch (error) {
    console.error('GET /api/gastos', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await esAdmin())) {
      return NextResponse.json({ ok: false, error: 'No tenés permiso para esta acción' }, { status: 403 })
    }

    await connectDB()

    const body = await req.json()

    if (!body.descripcion || !body.categoria || !body.monto || !body.fecha) {
      return NextResponse.json(
        { ok: false, error: 'Faltan campos obligatorios' },
        { status: 400 }
      )
    }

    const { pagadoDeCaja, ...datos } = body
    delete datos.caja // la caja la fija el servidor, nunca el cliente
    let caja = null
    if (pagadoDeCaja) {
      const abierta = await CashRegister.findOne({ estado: 'abierta' }).sort({ horaApertura: -1 })
      if (!abierta) {
        return NextResponse.json(
          { ok: false, error: 'No hay caja abierta. Abrí la caja o destildá "Pagado con plata de la caja".' },
          { status: 400 }
        )
      }
      caja = abierta._id
    }

    const gasto = await Expense.create({ ...datos, caja })

    return NextResponse.json(
      { ok: true, data: gasto, mensaje: 'Gasto registrado correctamente' },
      { status: 201 }
    )
  } catch (error) {
    console.error('POST /api/gastos', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}