import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db/mongoose'
import Sale from '@/models/Sale'
import '@/models/User'
import { checkAuth } from '@/lib/api-auth'
import { esTipoPeriodo, fechaISOValida, hoyArgISO, rangoPeriodo, diasDelPeriodo } from '@/lib/periodos'

// Reporte de ventas por dia / semana (sabado a viernes) / mes, en hora Argentina.
export async function GET(req: NextRequest) {
  try {
    const { error } = await checkAuth()
    if (error) return error

    await connectDB()

    const { searchParams } = new URL(req.url)
    const tipoParam = searchParams.get('tipo')
    const fechaParam = searchParams.get('fecha')
    const tipo = esTipoPeriodo(tipoParam) ? tipoParam : 'dia'
    const fecha = fechaISOValida(fechaParam) ? fechaParam : hoyArgISO()

    const rango = rangoPeriodo(tipo, fecha)
    const filtroFecha = { createdAt: { $gte: rango.desde, $lt: rango.hasta } }
    const filtroCompletadas = { ...filtroFecha, estado: 'completada' }

    const [totales, porFormaPago, porDiaAgg, topProductos, ventas] = await Promise.all([
      Sale.aggregate([
        { $match: filtroCompletadas },
        {
          $group: {
            _id: null,
            totalVentas: { $sum: '$total' },
            totalCostos: { $sum: '$costoTotal' },
            ganancia: { $sum: '$ganancia' },
            cantidadVentas: { $sum: 1 },
            unidades: { $sum: { $sum: '$items.cantidad' } },
          },
        },
      ]),
      Sale.aggregate([
        { $match: filtroCompletadas },
        {
          $group: {
            _id: '$formaPago',
            total: { $sum: '$total' },
            cantidad: { $sum: 1 },
          },
        },
        { $sort: { total: -1 } },
        { $project: { formaPago: '$_id', total: 1, cantidad: 1, _id: 0 } },
      ]),
      Sale.aggregate([
        { $match: filtroCompletadas },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '-03:00' } },
            total: { $sum: '$total' },
            costo: { $sum: '$costoTotal' },
            ganancia: { $sum: '$ganancia' },
            cantidad: { $sum: 1 },
          },
        },
      ]),
      Sale.aggregate([
        { $match: filtroCompletadas },
        { $unwind: '$items' },
        {
          $group: {
            _id: { codigo: '$items.codigo', nombre: '$items.nombre' },
            cantidad: { $sum: '$items.cantidad' },
            total: { $sum: '$items.subtotal' },
          },
        },
        { $sort: { total: -1 } },
        { $limit: 15 },
        { $project: { codigo: '$_id.codigo', nombre: '$_id.nombre', cantidad: 1, total: 1, _id: 0 } },
      ]),
      Sale.find(filtroFecha)
        .populate('vendedor', 'nombre')
        .sort({ createdAt: 1, numero: 1 })
        .select('numero cliente items total costoTotal ganancia formaPago estado nota vendedor createdAt')
        .lean(),
    ])

    const porDia = diasDelPeriodo(rango).map(function (dia) {
      const encontrado = porDiaAgg.find(function (d) { return d._id === dia })
      return {
        fecha: dia,
        total: encontrado?.total ?? 0,
        costo: encontrado?.costo ?? 0,
        ganancia: encontrado?.ganancia ?? 0,
        cantidad: encontrado?.cantidad ?? 0,
      }
    })

    const t = totales[0] ?? { totalVentas: 0, totalCostos: 0, ganancia: 0, cantidadVentas: 0, unidades: 0 }
    const anuladas = ventas.filter(function (v) { return v.estado === 'anulada' })

    return NextResponse.json({
      ok: true,
      data: {
        tipo,
        fecha,
        inicio: rango.inicioISO,
        fin: rango.finISO,
        etiqueta: rango.etiqueta,
        totalVentas: t.totalVentas,
        totalCostos: t.totalCostos,
        ganancia: t.ganancia,
        cantidadVentas: t.cantidadVentas,
        unidades: t.unidades,
        cantidadAnuladas: anuladas.length,
        totalAnuladas: anuladas.reduce(function (acc, v) { return acc + (v.total || 0) }, 0),
        porFormaPago,
        porDia,
        topProductos,
        ventas,
      },
    })
  } catch (error) {
    console.error('GET /api/reportes/ventas', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}
