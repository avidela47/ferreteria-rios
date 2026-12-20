'use client'

import { useState } from 'react'
import { Toaster } from 'sonner'
import Link from 'next/link'
import { Star } from 'lucide-react'
import ReporteVentas from '@/components/reportes/ReporteVentas'
import ReporteMensual from '@/components/reportes/ReporteMensual'

export default function ReportesPage() {
  const [vista, setVista] = useState<'ventas' | 'resultado'>('ventas')

  return (
    <div className="p-6 print:p-0">
      <Toaster richColors position="top-right" />
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-blue-500">Reportes</h1>
          <p className="text-slate-500 text-sm mt-1">Ventas por día, semana (sábado a viernes) o mes</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setVista('ventas')}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              vista === 'ventas'
                ? 'bg-orange-500 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Ventas
          </button>
          <button
            onClick={() => setVista('resultado')}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              vista === 'resultado'
                ? 'bg-orange-500 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Resultado mensual
          </button>
          <Link
            href="/dashboard/reportes/pareto"
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 transition-colors"
          >
            <Star size={15} className="text-yellow-500" />
            Análisis 80/20
          </Link>
        </div>
      </div>

      {vista === 'ventas' ? <ReporteVentas /> : <ReporteMensual />}
    </div>
  )
}
