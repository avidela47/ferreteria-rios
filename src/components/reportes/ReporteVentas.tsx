'use client'

import { useState, useEffect } from 'react'
import { formatPeso } from '@/lib/utils'
import { TipoPeriodo, hoyArgISO, nombreDia, fechaCorta } from '@/lib/periodos'
import SelectorPeriodo from './SelectorPeriodo'
import EncabezadoImpresion from './EncabezadoImpresion'

interface ItemVenta {
  codigo?: string
  nombre: string
  cantidad: number
  precioVenta: number
  subtotal: number
}

interface Venta {
  _id: string
  numero: number
  cliente: string
  items: ItemVenta[]
  total: number
  costoTotal: number
  ganancia: number
  formaPago: string
  estado: string
  nota?: string
  vendedor?: { nombre?: string } | null
  createdAt: string
}

interface ReporteVentasData {
  tipo: TipoPeriodo
  etiqueta: string
  totalVentas: number
  totalCostos: number
  ganancia: number
  cantidadVentas: number
  unidades: number
  cantidadAnuladas: number
  totalAnuladas: number
  porFormaPago: { formaPago: string; total: number; cantidad: number }[]
  porDia: { fecha: string; total: number; costo: number; ganancia: number; cantidad: number }[]
  topProductos: { codigo?: string; nombre: string; cantidad: number; total: number }[]
  ventas: Venta[]
}

const FORMAS_PAGO: Record<string, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
  posnet: 'Posnet',
}

function horaArg(fecha: string) {
  return new Intl.DateTimeFormat('es-AR', {
    hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date(fecha))
}

function fechaHoraArg(fecha: string) {
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date(fecha))
}

export default function ReporteVentas() {
  const [tipo, setTipo] = useState<TipoPeriodo>('dia')
  const [fecha, setFecha] = useState(hoyArgISO())
  const [data, setData] = useState<ReporteVentasData | null>(null)
  const [loading, setLoading] = useState(true)
  const [conDetalle, setConDetalle] = useState(true)

  useEffect(() => {
    const fetchReporte = async () => {
      setLoading(true)
      const res = await fetch('/api/reportes/ventas?tipo=' + tipo + '&fecha=' + fecha)
      const json = await res.json()
      setData(json.ok ? json.data : null)
      setLoading(false)
    }
    fetchReporte()
  }, [tipo, fecha])

  const margen = data && data.totalVentas > 0 ? (data.ganancia / data.totalVentas) * 100 : 0
  const ticketPromedio = data && data.cantidadVentas > 0 ? data.totalVentas / data.cantidadVentas : 0

  return (
    <div className="space-y-6 print:space-y-4">
      <SelectorPeriodo
        tipo={tipo}
        fecha={fecha}
        onChange={function (t, f) { setTipo(t); setFecha(f) }}
        onImprimir={function () { window.print() }}
      />

      <label className="flex items-center gap-2 text-sm text-slate-600 print:hidden">
        <input
          type="checkbox"
          checked={conDetalle}
          onChange={function (e) { setConDetalle(e.target.checked) }}
          className="accent-orange-500"
        />
        Mostrar e imprimir el detalle de cada venta (productos)
      </label>

      {loading ? (
        <div className="p-8 text-center text-slate-400">Cargando reporte...</div>
      ) : !data ? (
        <div className="p-8 text-center text-slate-400">No se pudo cargar el reporte</div>
      ) : (
        <>
          <EncabezadoImpresion titulo="Reporte de ventas" periodo={data.etiqueta} />

          {/* Totales */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4 print:gap-2">
            <div className="bg-white rounded-xl p-5 shadow-sm border-l-4 border-l-orange-500 print:p-2 print:shadow-none print:border">
              <p className="text-sm text-slate-500">Total vendido</p>
              <p className="text-2xl font-bold text-orange-500 print:text-lg">{formatPeso(data.totalVentas)}</p>
              <p className="text-xs text-slate-400 mt-1">{data.cantidadVentas} ventas · {data.unidades} unidades</p>
            </div>
            <div className="bg-white rounded-xl p-5 shadow-sm border-l-4 border-l-slate-400 print:p-2 print:shadow-none print:border">
              <p className="text-sm text-slate-500">Costo total</p>
              <p className="text-2xl font-bold text-slate-700 print:text-lg">{formatPeso(data.totalCostos)}</p>
              <p className="text-xs text-slate-400 mt-1">costo de la mercadería vendida</p>
            </div>
            <div className="bg-white rounded-xl p-5 shadow-sm border-l-4 border-l-green-500 print:p-2 print:shadow-none print:border">
              <p className="text-sm text-slate-500">Ganancia</p>
              <p className="text-2xl font-bold text-green-600 print:text-lg">{formatPeso(data.ganancia)}</p>
              <p className="text-xs text-slate-400 mt-1">{margen.toFixed(1)}% sobre lo vendido</p>
            </div>
            <div className="bg-white rounded-xl p-5 shadow-sm border-l-4 border-l-blue-500 print:p-2 print:shadow-none print:border">
              <p className="text-sm text-slate-500">Ticket promedio</p>
              <p className="text-2xl font-bold text-blue-500 print:text-lg">{formatPeso(ticketPromedio)}</p>
              <p className="text-xs text-slate-400 mt-1">
                {data.cantidadAnuladas > 0
                  ? data.cantidadAnuladas + ' anuladas (' + formatPeso(data.totalAnuladas) + ', no suman)'
                  : 'sin ventas anuladas'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print:grid-cols-2 print:gap-3">
            {/* Por forma de pago */}
            <div className="bg-white rounded-3xl shadow-sm p-5 print:p-2 print:shadow-none print:border print:rounded-lg break-inside-avoid">
              <h3 className="font-medium text-slate-700 mb-3">Por forma de pago</h3>
              {data.porFormaPago.length === 0 ? (
                <p className="text-sm text-slate-400">Sin ventas</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-400 border-b border-slate-100">
                      <th className="pb-2 font-medium">Forma de pago</th>
                      <th className="pb-2 font-medium text-center">Ventas</th>
                      <th className="pb-2 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.porFormaPago.map(function (f) {
                      return (
                        <tr key={f.formaPago} className="border-b border-slate-50 last:border-0">
                          <td className="py-1.5 text-slate-700">{FORMAS_PAGO[f.formaPago] || f.formaPago}</td>
                          <td className="py-1.5 text-center text-slate-500">{f.cantidad}</td>
                          <td className="py-1.5 text-right font-medium">{formatPeso(f.total)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Por dia (semana y mes) */}
            {data.tipo !== 'dia' && (
              <div className="bg-white rounded-3xl shadow-sm p-5 print:p-2 print:shadow-none print:border print:rounded-lg break-inside-avoid">
                <h3 className="font-medium text-slate-700 mb-3">Por día</h3>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-400 border-b border-slate-100">
                      <th className="pb-2 font-medium">Día</th>
                      <th className="pb-2 font-medium text-center">Ventas</th>
                      <th className="pb-2 font-medium text-right">Ganancia</th>
                      <th className="pb-2 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.porDia.map(function (d) {
                      return (
                        <tr key={d.fecha} className={'border-b border-slate-50 last:border-0 ' + (d.cantidad === 0 ? 'text-slate-300' : '')}>
                          <td className="py-1 text-slate-700">{nombreDia(d.fecha).slice(0, 3)} {fechaCorta(d.fecha)}</td>
                          <td className="py-1 text-center">{d.cantidad}</td>
                          <td className="py-1 text-right text-green-600">{formatPeso(d.ganancia)}</td>
                          <td className="py-1 text-right font-medium">{formatPeso(d.total)}</td>
                        </tr>
                      )
                    })}
                    <tr className="border-t-2 border-slate-200 font-semibold">
                      <td className="py-1.5">Total</td>
                      <td className="py-1.5 text-center">{data.cantidadVentas}</td>
                      <td className="py-1.5 text-right text-green-600">{formatPeso(data.ganancia)}</td>
                      <td className="py-1.5 text-right">{formatPeso(data.totalVentas)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {/* Productos mas vendidos */}
            {data.topProductos.length > 0 && (
              <div className={'bg-white rounded-3xl shadow-sm p-5 print:p-2 print:shadow-none print:border print:rounded-lg break-inside-avoid ' + (data.tipo === 'dia' ? '' : 'lg:col-span-2 print:col-span-2')}>
                <h3 className="font-medium text-slate-700 mb-3">Productos más vendidos</h3>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-400 border-b border-slate-100">
                      <th className="pb-2 font-medium">Código</th>
                      <th className="pb-2 font-medium">Producto</th>
                      <th className="pb-2 font-medium text-center">Cant.</th>
                      <th className="pb-2 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topProductos.map(function (p, i) {
                      return (
                        <tr key={i} className="border-b border-slate-50 last:border-0">
                          <td className="py-1 text-xs text-slate-500">{p.codigo || '-'}</td>
                          <td className="py-1 text-slate-700">{p.nombre}</td>
                          <td className="py-1 text-center text-slate-500">{p.cantidad}</td>
                          <td className="py-1 text-right font-medium">{formatPeso(p.total)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Detalle de cada venta, con los mismos datos que la ficha de la venta */}
          {conDetalle && (
            <div className="space-y-3">
              <h3 className="font-medium text-slate-700 print:break-before-page">
                Detalle de ventas ({data.ventas.length})
              </h3>
              {data.ventas.length === 0 && (
                <div className="bg-white rounded-3xl p-8 text-center text-slate-400 text-sm">No hay ventas en este período</div>
              )}
              {data.ventas.map(function (v) {
                const anulada = v.estado === 'anulada'
                return (
                  <div
                    key={v._id}
                    className={'bg-white rounded-2xl shadow-sm p-4 print:shadow-none print:border print:rounded-md print:p-2 break-inside-avoid ' + (anulada ? 'opacity-60' : '')}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-sm mb-2">
                      <span className="font-bold text-slate-800">Venta #{v.numero}</span>
                      <span><span className="text-slate-400">Fecha:</span> {data.tipo === 'dia' ? horaArg(v.createdAt) : fechaHoraArg(v.createdAt)}</span>
                      <span><span className="text-slate-400">Cliente:</span> {v.cliente}</span>
                      <span><span className="text-slate-400">Pago:</span> {FORMAS_PAGO[v.formaPago] || v.formaPago}</span>
                      {v.vendedor?.nombre && <span><span className="text-slate-400">Vendedor:</span> {v.vendedor.nombre}</span>}
                      <span className={anulada ? 'text-red-500 font-semibold' : 'text-green-600'}>
                        {anulada ? 'ANULADA' : 'Completada'}
                      </span>
                    </div>
                    <table className="w-full text-xs sm:text-sm print:text-xs">
                      <thead>
                        <tr className="text-left text-slate-400 border-b border-slate-100">
                          <th className="py-1 font-medium w-20">Código</th>
                          <th className="py-1 font-medium">Producto</th>
                          <th className="py-1 font-medium text-center w-14">Cant.</th>
                          <th className="py-1 font-medium text-right w-28">P. Unit.</th>
                          <th className="py-1 font-medium text-right w-28">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {v.items.map(function (it, i) {
                          return (
                            <tr key={i} className="border-b border-slate-50 last:border-0">
                              <td className="py-1 text-slate-500">{it.codigo || '-'}</td>
                              <td className="py-1 text-slate-700">{it.nombre}</td>
                              <td className="py-1 text-center">{it.cantidad}</td>
                              <td className="py-1 text-right text-slate-500">{formatPeso(it.precioVenta)}</td>
                              <td className="py-1 text-right">{formatPeso(it.subtotal)}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                    <div className="flex flex-wrap justify-end gap-x-6 text-sm mt-2 pt-2 border-t border-slate-100">
                      <span><span className="text-slate-400">Costo total:</span> {formatPeso(v.costoTotal)}</span>
                      <span className="text-green-600"><span className="text-slate-400">Ganancia:</span> {formatPeso(v.ganancia)}</span>
                      <span className="font-bold text-orange-500"><span className="text-slate-700">Total:</span> {formatPeso(v.total)}</span>
                    </div>
                    {v.nota && <p className="text-xs text-slate-400 mt-1">Nota: {v.nota}</p>}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
