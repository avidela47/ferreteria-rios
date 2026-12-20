'use client'

import { ChevronLeft, ChevronRight, Printer } from 'lucide-react'
import { TipoPeriodo, moverPeriodo, rangoPeriodo, hoyArgISO } from '@/lib/periodos'

interface Props {
  tipo: TipoPeriodo
  fecha: string
  onChange: (tipo: TipoPeriodo, fecha: string) => void
  onImprimir?: () => void
}

const TIPOS: { valor: TipoPeriodo; label: string }[] = [
  { valor: 'dia', label: 'Día' },
  { valor: 'semana', label: 'Semana' },
  { valor: 'mes', label: 'Mes' },
]

export default function SelectorPeriodo({ tipo, fecha, onChange, onImprimir }: Props) {
  const rango = rangoPeriodo(tipo, fecha)
  const hoy = hoyArgISO()
  const esActual = hoy >= rango.inicioISO && hoy <= rango.finISO

  return (
    <div className="bg-white rounded-3xl shadow-sm p-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
        {TIPOS.map(function (t) {
          return (
            <button
              key={t.valor}
              onClick={function () { onChange(t.valor, fecha) }}
              className={'px-4 py-1.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ' + (
                tipo === t.valor ? 'bg-orange-500 text-white' : 'text-slate-600 hover:bg-white'
              )}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={function () { onChange(tipo, moverPeriodo(tipo, fecha, -1)) }}
          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
          title="Anterior"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="text-sm sm:text-base font-semibold text-blue-500 min-w-56 text-center">
          {rango.etiqueta}
        </span>
        <button
          onClick={function () { onChange(tipo, moverPeriodo(tipo, fecha, 1)) }}
          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
          title="Siguiente"
        >
          <ChevronRight size={18} />
        </button>
        <input
          type="date"
          value={fecha}
          onChange={function (e) { if (e.target.value) onChange(tipo, e.target.value) }}
          className="border border-slate-200 rounded-lg px-2 py-1 text-sm text-slate-600"
          title="Elegir fecha"
        />
        {!esActual && (
          <button
            onClick={function () { onChange(tipo, hoy) }}
            className="text-xs text-orange-500 hover:underline cursor-pointer"
          >
            Hoy
          </button>
        )}
      </div>

      {onImprimir && (
        <button
          onClick={onImprimir}
          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-medium cursor-pointer"
        >
          <Printer size={16} />
          Imprimir
        </button>
      )}
    </div>
  )
}
