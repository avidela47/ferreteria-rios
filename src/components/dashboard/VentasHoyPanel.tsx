'use client'

import { BarChart, Bar, Cell, XAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { formatPeso, formatPesoEntero } from '@/lib/utils'
import { COLORES, TOOLTIP_STYLE } from '@/lib/colores'
import { fechaCorta, nombreDia } from '@/lib/periodos'

interface Props {
  hoy: string
  ventasHoy: number
  gananciaHoy: number
  cantidad: number
  promedioDia: number | null
  dias: { fecha: string; total: number; ganancia: number }[]
}

const PLURAL: Record<string, string> = { Domingo: 'domingos', 'Sábado': 'sábados' }

export default function VentasHoyPanel({ hoy, ventasHoy, gananciaHoy, cantidad, promedioDia, dias }: Props) {
  const dia = nombreDia(hoy)
  const diaPlural = PLURAL[dia] ?? dia.toLowerCase()
  const avance = promedioDia ? Math.round((ventasHoy / promedioDia) * 100) : null

  return (
    <section className="h-full rounded-3xl bg-linear-to-br from-blue-500 to-marca text-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row gap-5">
      <div className="sm:w-1/2 min-w-0">
        <h2 className="text-sm font-medium text-white/80">Ventas de hoy</h2>
        <p className="text-4xl font-bold tracking-tight mt-1">{formatPesoEntero(ventasHoy)}</p>
        <p className="text-sm text-white/80 mt-1">
          {cantidad} {cantidad === 1 ? 'venta' : 'ventas'} · ganancia {formatPesoEntero(gananciaHoy)}
        </p>

        {promedioDia !== null && avance !== null && (
          <div className="mt-5">
            <div className="h-2 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full rounded-full bg-orange-500" style={{ width: Math.min(avance, 100) + '%' }} />
            </div>
            <p className="text-xs text-white/80 mt-2">
              {avance}% de lo que vendés en promedio los {diaPlural} ({formatPesoEntero(promedioDia)})
            </p>
          </div>
        )}
      </div>

      <div className="sm:w-1/2 min-w-0 flex flex-col">
        <h3 className="text-xs text-white/80 mb-2">Últimos 14 días</h3>
        <div className="relative h-32 sm:h-auto sm:flex-1 sm:min-h-32">
          <div className="absolute inset-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={200}>
              <BarChart data={dias} margin={{ top: 4, right: 0, left: 0, bottom: 0 }} barCategoryGap={4}>
                <XAxis
                  dataKey="fecha"
                  tickFormatter={fechaCorta}
                  ticks={[dias[0]?.fecha, dias[6]?.fecha, dias[13]?.fecha].filter(Boolean)}
                  interval={0}
                  tick={{ fontSize: 11, fill: '#ffffffcc' }}
                  axisLine={{ stroke: '#ffffff40' }}
                  tickLine={false}
                  padding={{ left: 8, right: 8 }}
                />
                <Tooltip
                  cursor={{ fill: '#ffffff1a' }}
                  formatter={function (value) { return [formatPeso(Number(value ?? 0)), 'Ventas'] }}
                  labelFormatter={function (f) { return nombreDia(String(f)) + ' ' + fechaCorta(String(f)) }}
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={{ color: COLORES.navy }}
                  itemStyle={{ color: COLORES.navy }}
                />
                <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
                  {dias.map(function (d) {
                    return <Cell key={d.fecha} fill={d.fecha === hoy ? COLORES.naranja : '#9DB6EE'} />
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  )
}
