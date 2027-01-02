'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts'
import { formatPeso, formatPesoCorto } from '@/lib/utils'
import { COLORES, TOOLTIP_STYLE } from '@/lib/colores'

interface Punto {
  dia: number
  ventasAcumuladas: number
  gananciaAcumulada: number
  gastosFijosAcumulados: number
}

interface Props {
  data: Punto[]
  diasDelMes: number
  puntoEquilibrio?: number | null
  /** El punto de equilibrio usa datos del mes anterior */
  estimado?: boolean
}

const NOMBRES: Record<string, string> = {
  ventasAcumuladas: 'Ventas',
  gananciaAcumulada: 'Ganancia',
  gastosFijosAcumulados: 'Gastos fijos',
}

export default function VentasChart({ data, diasDelMes, puntoEquilibrio, estimado = false }: Props) {
  // El primer día hay un solo punto: sin marca no se vería nada
  const punto = data.length === 1 ? { r: 4 } : false
  const nombrePE = estimado ? 'Punto de equilibrio (estimado)' : 'Punto de equilibrio'
  return (
    <div className="bg-white rounded-3xl shadow-sm hover:shadow-md transition-shadow duration-200 p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-blue-500">Progreso del mes vs. punto de equilibrio</h3>
      </div>
      <div className="relative h-64 lg:h-auto lg:min-h-64 lg:flex-1 w-full min-w-0 overflow-hidden">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={200}>
            <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="dia"
                type="number"
                domain={[1, diasDelMes]}
                ticks={[1, 5, 10, 15, 20, 25, diasDelMes]}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={function (v) { return 'Día ' + v }}
                minTickGap={24}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={68}
                tickFormatter={function (v) { return formatPesoCorto(v) }}
              />
              <Tooltip
                formatter={function (value, name) {
                  const clave = String(name)
                  return [formatPeso(Number(value ?? 0)), NOMBRES[clave] ?? clave]
                }}
                labelFormatter={function (label) { return 'Día ' + label }}
                contentStyle={TOOLTIP_STYLE}
              />
              <Line type="monotone" dataKey="ventasAcumuladas" stroke={COLORES.naranja} strokeWidth={2.5} dot={punto} />
              <Line type="monotone" dataKey="gananciaAcumulada" stroke={COLORES.azul} strokeWidth={2.5} dot={punto} />
              <Line type="monotone" dataKey="gastosFijosAcumulados" stroke={COLORES.gris} strokeWidth={2} strokeDasharray="4 2" dot={punto} />
              {puntoEquilibrio != null && (
                <ReferenceLine
                  y={puntoEquilibrio}
                  ifOverflow="extendDomain"
                  stroke={COLORES.navyOscuro}
                  strokeDasharray="6 4"
                  strokeWidth={2}
                  label={{ value: nombrePE, position: 'insideTopRight', fontSize: 10, fontWeight: 600, fill: COLORES.navyOscuro }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" /> Ventas acumuladas</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-marca inline-block" /> Ganancia acumulada</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block" /> Gastos fijos acumulados</span>
        {puntoEquilibrio != null && (
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-0.5 bg-blue-900 inline-block" /> {nombrePE}</span>
        )}
      </div>
    </div>
  )
}