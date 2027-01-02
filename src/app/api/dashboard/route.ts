import { NextResponse } from 'next/server'
import connectDB from '@/lib/db/mongoose'
import { checkAuth } from '@/lib/api-auth'
import Sale from '@/models/Sale'
import Product from '@/models/Product'
import Expense from '@/models/Expense'
import TaxRecord from '@/models/TaxRecord'
import Fiado from '@/models/Fiado'
import StockAdjustment from '@/models/StockAdjustment'
import { MOTIVOS_SIN_PERDIDA } from '@/lib/bajas'
import { diasDelPeriodo, hoyArgISO, moverPeriodo, rangoPeriodo } from '@/lib/periodos'
import { promedioMismoDia, serieUltimosDias } from '@/lib/dashboard'
import '@/models/Category'
import '@/models/Supplier'

export async function GET() {
  try {
    const { error } = await checkAuth()
    if (error) return error

    await connectDB()

    const ahora = new Date()
    const offsetArgentina = 3 * 60 * 60 * 1000
    const ahoraArg = new Date(ahora.getTime() - offsetArgentina)

    const inicioDia = new Date(Date.UTC(
      ahoraArg.getUTCFullYear(),
      ahoraArg.getUTCMonth(),
      ahoraArg.getUTCDate(),
      3, 0, 0
    ))

    // Semana del negocio: de sábado a viernes, igual que en Reportes
    const hoyISO = hoyArgISO()
    const semana = rangoPeriodo('semana', hoyISO)
    const DIA_MS = 24 * 60 * 60 * 1000

    const inicioMes = new Date(Date.UTC(
      ahoraArg.getUTCFullYear(),
      ahoraArg.getUTCMonth(),
      1,
      3, 0, 0
    ))

    const inicioMesAnterior = new Date(Date.UTC(
      ahoraArg.getUTCFullYear(),
      ahoraArg.getUTCMonth() - 1,
      1,
      3, 0, 0
    ))
    // el mes anterior termina justo donde arranca el actual (exclusivo)
    const finMesAnterior = inicioMes

    // Para las tendencias (flechitas de Ventas y Gastos del mes) se compara contra
    // los mismos días del mes anterior: del 1 hasta el mismo momento transcurrido.
    // Si no, a mitad de mes siempre daba "abajo" por comparar contra un mes completo.
    const transcurridoMes = ahora.getTime() - inicioMes.getTime()
    const corteMesAnterior = new Date(
      Math.min(inicioMesAnterior.getTime() + transcurridoMes, finMesAnterior.getTime())
    )

    const finMesActual = new Date(Date.UTC(
      ahoraArg.getUTCFullYear(),
      ahoraArg.getUTCMonth() + 1,
      1,
      3, 0, 0
    ))

    const ventasHoy = await Sale.aggregate([
      { $match: { estado: 'completada', createdAt: { $gte: inicioDia } } },
      { $group: { _id: null, total: { $sum: '$total' }, ganancia: { $sum: '$ganancia' }, cantidad: { $sum: 1 } } },
    ])

    const ventasSemana = await Sale.aggregate([
      { $match: { estado: 'completada', createdAt: { $gte: semana.desde } } },
      { $group: { _id: null, total: { $sum: '$total' } } },
    ])

    const ventasMes = await Sale.aggregate([
      { $match: { estado: 'completada', createdAt: { $gte: inicioMes } } },
      { $group: { _id: null, total: { $sum: '$total' }, ganancia: { $sum: '$ganancia' } } },
    ])

    const ventasMesAnterior = await Sale.aggregate([
      {
        $match: {
          estado: 'completada',
          createdAt: { $gte: inicioMesAnterior, $lt: corteMesAnterior },
        },
      },
      { $group: { _id: null, total: { $sum: '$total' }, ganancia: { $sum: '$ganancia' } } },
    ])

    const gastosMes = await Expense.aggregate([
      { $match: { activo: true, fecha: { $gte: inicioMes } } },
      { $group: { _id: null, total: { $sum: '$monto' } } },
    ])

    const gastosRecurrentesMes = await Expense.aggregate([
      { $match: { activo: true, recurrente: true, fecha: { $gte: inicioMes } } },
      { $group: { _id: null, total: { $sum: '$monto' } } },
    ])

    const impuestosPagadosMes = await TaxRecord.aggregate([
      { $match: { pagado: true, vencimiento: { $gte: inicioMes, $lt: finMesActual } } },
      { $group: { _id: null, total: { $sum: '$monto' } } },
    ])

    const gastosMesAnterior = await Expense.aggregate([
      {
        $match: {
          activo: true,
          fecha: { $gte: inicioMesAnterior, $lt: corteMesAnterior },
        },
      },
      { $group: { _id: null, total: { $sum: '$monto' } } },
    ])

    const impuestosPagadosMesAnterior = await TaxRecord.aggregate([
      { $match: { pagado: true, vencimiento: { $gte: inicioMesAnterior, $lt: finMesAnterior } } },
      { $group: { _id: null, total: { $sum: '$monto' } } },
    ])

    const stockBajo = await Product.find({
      activo: true,
      $expr: { $lte: ['$cantidad', '$stockMinimo'] },
    })
      .populate('categoria', 'nombre')
      .sort({ cantidad: 1, nombre: 1 })
      .limit(8)

    const ultimasVentas = await Sale.find({ estado: 'completada' })
      .populate('vendedor', 'nombre')
      .sort({ createdAt: -1 })
      .limit(5)

    // Incluye los vencidos sin pagar, que van primero
    const impuestosPendientes = await TaxRecord.find({
      pagado: false,
    })
      .sort({ vencimiento: 1 })
      .limit(5)

    const bajasMes = await StockAdjustment.aggregate([
      { $match: { createdAt: { $gte: inicioMes }, motivo: { $nin: MOTIVOS_SIN_PERDIDA } } },
      { $group: { _id: null, cantidad: { $sum: '$cantidad' }, total: { $sum: { $multiply: ['$cantidad', '$precioCosto'] } }, registros: { $sum: 1 } } },
    ])

    const ultimasBajas = await StockAdjustment.find()
      .sort({ createdAt: -1 })
      .limit(5)

    // --- Tendencias (null si no hay dato del mes anterior para comparar) ---
    const totalVentasMes = ventasMes[0]?.total ?? 0
    const totalVentasMesAnterior = ventasMesAnterior[0]?.total ?? 0
    const tendenciaVentasMes =
      totalVentasMesAnterior > 0
        ? Math.round(((totalVentasMes - totalVentasMesAnterior) / totalVentasMesAnterior) * 1000) / 10
        : null

    const totalGastosMes = gastosMes[0]?.total ?? 0
    const totalGastosMesAnterior = gastosMesAnterior[0]?.total ?? 0

    const totalGastosRecurrentesMes = gastosRecurrentesMes[0]?.total ?? 0
    const totalImpuestosPagadosMes = impuestosPagadosMes[0]?.total ?? 0
    const totalFijosMes = totalGastosRecurrentesMes + totalImpuestosPagadosMes
    const gananciaMesActual = ventasMes[0]?.ganancia ?? 0
    const margenBrutoPromedio = totalVentasMes > 0 ? gananciaMesActual / totalVentasMes : 0
    const puntoEquilibrio = margenBrutoPromedio > 0 ? totalFijosMes / margenBrutoPromedio : null

    // "Gastos del mes" tiene que incluir los impuestos pagados (viven en otra colección, TaxRecord),
    // sino queda un número menor a "Gastos fijos" del gráfico, que sí los suma. Con esto es siempre >=.
    const totalImpuestosPagadosMesAnterior = impuestosPagadosMesAnterior[0]?.total ?? 0
    const gastosMesConImpuestos = totalGastosMes + totalImpuestosPagadosMes
    const gastosMesAnteriorConImpuestos = totalGastosMesAnterior + totalImpuestosPagadosMesAnterior
    const tendenciaGastosMesFinal =
      gastosMesAnteriorConImpuestos > 0
        ? Math.round(((gastosMesConImpuestos - gastosMesAnteriorConImpuestos) / gastosMesAnteriorConImpuestos) * 1000) / 10
        : null

    // --- NUEVO: progreso acumulado del mes en curso (ventas, ganancia, gastos fijos) ---
    // para graficar contra el punto de equilibrio, ya que ambos son conceptos del mes calendario
    const diasTranscurridos = ahoraArg.getUTCDate()

    const ventasPorDiaMesRaw = await Sale.aggregate([
      { $match: { estado: 'completada', createdAt: { $gte: inicioMes, $lt: finMesActual } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '-03:00' } },
          total: { $sum: '$total' },
          ganancia: { $sum: '$ganancia' },
        },
      },
    ])
    const mapaVentasPorDiaMes = new Map(ventasPorDiaMesRaw.map((v) => [v._id, v]))

    const gastosFijosPorDiaRaw = await Expense.aggregate([
      { $match: { activo: true, recurrente: true, fecha: { $gte: inicioMes, $lt: finMesActual } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$fecha', timezone: '-03:00' } },
          total: { $sum: '$monto' },
        },
      },
    ])
    const impuestosPorDiaRaw = await TaxRecord.aggregate([
      { $match: { pagado: true, vencimiento: { $gte: inicioMes, $lt: finMesActual } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$vencimiento', timezone: '-03:00' } },
          total: { $sum: '$monto' },
        },
      },
    ])
    const mapaGastosFijosPorDia = new Map<string, number>()
    gastosFijosPorDiaRaw.forEach((g) => {
      mapaGastosFijosPorDia.set(g._id, (mapaGastosFijosPorDia.get(g._id) ?? 0) + g.total)
    })
    impuestosPorDiaRaw.forEach((g) => {
      mapaGastosFijosPorDia.set(g._id, (mapaGastosFijosPorDia.get(g._id) ?? 0) + g.total)
    })

    let acumVentas = 0
    let acumGanancia = 0
    let acumGastosFijos = 0
    const progresoMes = []
    for (let dia = 1; dia <= diasTranscurridos; dia++) {
      const fechaDelDia = new Date(Date.UTC(ahoraArg.getUTCFullYear(), ahoraArg.getUTCMonth(), dia, 3, 0, 0))
      const clave = fechaDelDia.toISOString().slice(0, 10)
      const ventaDia = mapaVentasPorDiaMes.get(clave)
      acumVentas += ventaDia?.total ?? 0
      acumGanancia += ventaDia?.ganancia ?? 0
      acumGastosFijos += mapaGastosFijosPorDia.get(clave) ?? 0
      progresoMes.push({
        dia,
        ventasAcumuladas: Math.round(acumVentas),
        gananciaAcumulada: Math.round(acumGanancia),
        gastosFijosAcumulados: Math.round(acumGastosFijos),
      })
    }

    // --- Datos que no dependen del mes en curso, para que el 1° el panel no arranque vacío ---
    const filtroStockBajo = { activo: true, $expr: { $lte: ['$cantidad', '$stockMinimo'] } }
    const [
      ventasRecientesRaw,
      ventasMesAnteriorCompleto,
      fijosMesAnterior,
      stockBajoTotal,
      sinStockTotal,
      fiadosRaw,
      impuestosVencidos,
      masVendidosRaw,
    ] = await Promise.all([
      Sale.aggregate([
        { $match: { estado: 'completada', createdAt: { $gte: new Date(inicioDia.getTime() - 28 * DIA_MS) } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '-03:00' } },
            total: { $sum: '$total' },
            ganancia: { $sum: '$ganancia' },
          },
        },
      ]),
      Sale.aggregate([
        { $match: { estado: 'completada', createdAt: { $gte: inicioMesAnterior, $lt: finMesAnterior } } },
        { $group: { _id: null, total: { $sum: '$total' }, ganancia: { $sum: '$ganancia' } } },
      ]),
      Expense.aggregate([
        { $match: { activo: true, recurrente: true, fecha: { $gte: inicioMesAnterior, $lt: finMesAnterior } } },
        { $group: { _id: null, total: { $sum: '$monto' } } },
      ]),
      Product.countDocuments(filtroStockBajo),
      Product.countDocuments({ ...filtroStockBajo, cantidad: { $lte: 0 } }),
      Fiado.find({ estado: 'pendiente' }).select('cliente total createdAt').sort({ createdAt: 1 }).lean(),
      // El vencimiento se guarda como fecha a medianoche UTC: el que vence hoy todavía no está vencido
      TaxRecord.countDocuments({ pagado: false, vencimiento: { $lt: new Date(hoyISO) } }),
      Sale.aggregate([
        { $match: { estado: 'completada', createdAt: { $gte: new Date(inicioDia.getTime() - 29 * DIA_MS) } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.producto',
            nombre: { $last: '$items.nombre' },
            vendidos: { $sum: '$items.cantidad' },
            total: { $sum: '$items.subtotal' },
          },
        },
        { $sort: { total: -1, _id: 1 } },
        { $limit: 6 },
      ]),
    ])

    const ventasPorFecha = new Map<string, { total: number; ganancia: number }>(
      ventasRecientesRaw.map((v) => [v._id, { total: v.total, ganancia: v.ganancia }])
    )
    const ventasPorDia = serieUltimosDias(ventasPorFecha, hoyISO, 14)
    const promedioDiaHabitual = promedioMismoDia(ventasPorFecha, hoyISO)

    const semanaPasada = rangoPeriodo('semana', moverPeriodo('semana', hoyISO, -1))
    const ventasSemanaPasada = diasDelPeriodo(semanaPasada)
      .reduce((acc, dia) => acc + (ventasPorFecha.get(dia)?.total ?? 0), 0)

    const ventasAnt = ventasMesAnteriorCompleto[0]?.total ?? 0
    const gananciaAnt = ventasMesAnteriorCompleto[0]?.ganancia ?? 0
    const fijosAnt = (fijosMesAnterior[0]?.total ?? 0) + totalImpuestosPagadosMesAnterior
    const mesAnterior = {
      ventas: ventasAnt,
      ganancia: gananciaAnt,
      gastosFijos: fijosAnt,
      puntoEquilibrio: gananciaAnt > 0 ? fijosAnt / (gananciaAnt / ventasAnt) : null,
      /** Lo vendido el mes pasado hasta esta misma altura del mes */
      ventasMismaAltura: totalVentasMesAnterior,
    }

    const stockDeVendidos = await Product.find({ _id: { $in: masVendidosRaw.map((m) => m._id) }, activo: true })
      .select('cantidad stockMinimo unidad')
      .lean()
    const stockPorId = new Map(stockDeVendidos.map((p) => [String(p._id), p]))
    const masVendidos = masVendidosRaw.map((m) => {
      const p = stockPorId.get(String(m._id))
      return {
        _id: String(m._id),
        nombre: m.nombre,
        vendidos: Math.round(m.vendidos * 100) / 100,
        total: m.total,
        unidad: p?.unidad ?? '',
        stock: p ? p.cantidad : null,
        reponer: p ? p.cantidad <= p.stockMinimo : false,
      }
    })

    const fiadosPendientes = {
      total: fiadosRaw.reduce((acc, f) => acc + (f.total || 0), 0),
      clientes: new Set(fiadosRaw.map((f) => (f.cliente || '').trim().replace(/\s+/g, ' ').toLowerCase())).size,
      diasMasViejo: fiadosRaw.length > 0
        ? Math.floor((ahora.getTime() - new Date(fiadosRaw[0].createdAt).getTime()) / DIA_MS)
        : 0,
    }

    return NextResponse.json({
      ok: true,
      data: {
        ventasHoy: ventasHoy[0]?.total ?? 0,
        gananciaHoy: ventasHoy[0]?.ganancia ?? 0,
        cantidadVentasHoy: ventasHoy[0]?.cantidad ?? 0,
        ventasSemana: ventasSemana[0]?.total ?? 0,
        ventasMes: totalVentasMes,
        gananciaMes: ventasMes[0]?.ganancia ?? 0,
        tendenciaVentasMes,
        gastosMes: gastosMesConImpuestos,
        tendenciaGastosMes: tendenciaGastosMesFinal,
        gastosRecurrentesMes: totalFijosMes,
        margenBrutoPromedio,
        puntoEquilibrio,
        stockBajo,
        stockBajoTotal,
        sinStockTotal,
        ultimasVentas,
        impuestosPendientes,
        bajasMesCantidad: bajasMes[0]?.cantidad ?? 0,
        bajasMesTotal: bajasMes[0]?.total ?? 0,
        bajasMesRegistros: bajasMes[0]?.registros ?? 0,
        ultimasBajas,
        progresoMes,
        fecha: hoyISO,
        ventasPorDia,
        ventasSemanaPasada,
        promedioDiaHabitual,
        mesAnterior,
        masVendidos,
        fiadosPendientes,
        impuestosVencidos,
      },
    })
  } catch (error) {
    console.error('GET /api/dashboard', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}