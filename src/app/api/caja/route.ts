import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db/mongoose'
import CashRegister from '@/models/CashRegister'
import Sale from '@/models/Sale'
import { auth } from '@/lib/auth'

function sumarEgresos(egresos: { monto: number }[] | undefined) {
  return (egresos ?? []).reduce(function (acc, e) { return acc + e.monto }, 0)
}

function fechaHoyArgentina() {
  const ahora = new Date()
  const offsetArgentina = 3 * 60 * 60 * 1000
  const ahoraArg = new Date(ahora.getTime() - offsetArgentina)
  const y = ahoraArg.getUTCFullYear()
  const m = String(ahoraArg.getUTCMonth() + 1).padStart(2, '0')
  const d = String(ahoraArg.getUTCDate()).padStart(2, '0')
  return y + '-' + m + '-' + d
}

export async function GET() {
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 })
    }

    await connectDB()

    const fechaHoy = fechaHoyArgentina()
    // Busca CUALQUIER caja abierta (no solo la de hoy). Si una caja quedó abierta
    // de un día anterior, se muestra para poder cerrarla con su arqueo; si no,
    // quedaba huérfana y la sugerencia de apertura salía de un cierre viejo.
    const caja = await CashRegister.findOne({ estado: 'abierta' }).sort({ horaApertura: -1 })

    if (!caja) {
      // Sugerencia para abrir: lo que quedó en la última caja cerrada con arqueo
      const ultima = await CashRegister.findOne({
        estado: 'cerrada',
        efectivoQueda: { $ne: null },
      }).sort({ horaCierre: -1 })

      return NextResponse.json({
        ok: true,
        data: null,
        montoSugerido: ultima ? ultima.efectivoQueda : null,
      })
    }

    const ventasEfectivo = await Sale.aggregate([
      { $match: { estado: 'completada', formaPago: 'efectivo', createdAt: { $gte: caja.horaApertura } } },
      { $group: { _id: null, total: { $sum: '$total' } } },
    ])

    const ventasOtros = await Sale.aggregate([
      { $match: { estado: 'completada', formaPago: { $ne: 'efectivo' }, createdAt: { $gte: caja.horaApertura } } },
      { $group: { _id: '$formaPago', total: { $sum: '$total' } } },
    ])

    const efectivoVentas = ventasEfectivo[0]?.total ?? 0
    const egresosTotal = sumarEgresos(caja.egresos)
    const otrosVentas = ventasOtros.reduce(function (acc, v) { return acc + v.total }, 0)
    const otrosDetalle: Record<string, number> = {}
    ventasOtros.forEach(function (v) { otrosDetalle[v._id] = v.total })

    return NextResponse.json({
      ok: true,
      data: {
        _id: caja._id,
        fecha: caja.fecha,
        deOtroDia: caja.fecha !== fechaHoy,
        montoInicial: caja.montoInicial,
        usuarioApertura: caja.usuarioApertura,
        horaApertura: caja.horaApertura,
        estado: caja.estado,
        efectivoEsperado: caja.montoInicial + efectivoVentas - egresosTotal,
        efectivoVentas,
        egresos: caja.egresos ?? [],
        egresosTotal,
        otrosVentas,
        otrosDetalle,
      },
    })
  } catch (error) {
    console.error('GET /api/caja', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 })
    }

    await connectDB()
    const body = await req.json()
    const { montoInicial } = body

    const fechaHoy = fechaHoyArgentina()

    // Bloquea si hay CUALQUIER caja abierta. Ya no queda trabada para siempre
    // porque el GET ahora muestra también las cajas abiertas de días anteriores,
    // así que se pueden cerrar desde el dashboard.
    const existente = await CashRegister.findOne({ estado: 'abierta' })
    if (existente) {
      const msg = existente.fecha === fechaHoy
        ? 'Ya hay una caja abierta hoy. Cerrala antes de abrir otra.'
        : 'Quedó abierta la caja del ' + existente.fecha + '. Cerrala antes de abrir otra.'
      return NextResponse.json({ ok: false, error: msg }, { status: 400 })
    }

    const caja = await CashRegister.create({
      fecha: fechaHoy,
      montoInicial: montoInicial ?? 0,
      usuarioApertura: session.user?.nombre ?? '',
      horaApertura: new Date(),
      estado: 'abierta',
    })

    return NextResponse.json({ ok: true, data: caja, mensaje: 'Caja abierta correctamente' }, { status: 201 })
  } catch (error) {
    console.error('POST /api/caja', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}