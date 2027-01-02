import { ITaxRecord } from '@/types'
import { formatPeso, formatFecha } from '@/lib/utils'
import Link from 'next/link'
import { FileWarning } from 'lucide-react'

interface Props {
  impuestos: ITaxRecord[]
  /** Hoy en Argentina, 'YYYY-MM-DD' */
  hoy: string
}

export default function ImpuestosPendientes({ impuestos, hoy }: Props) {
  return (
    <div id="impuestos" className="bg-white rounded-3xl shadow-sm hover:shadow-md transition-shadow duration-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="bg-red-50 text-red-600 p-1.5 rounded-xl">
            <FileWarning size={16} />
          </div>
          <h2 className="font-bold text-blue-500">Impuestos pendientes</h2>
        </div>
        <Link href="/dashboard/impuestos" className="text-xs font-semibold text-orange-600 hover:text-orange-700 hover:underline cursor-pointer">
          Ver todo
        </Link>
      </div>

      {impuestos.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-6">No hay impuestos pendientes</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {impuestos.map((imp) => {
            const vencido = new Date(imp.vencimiento).toISOString().slice(0, 10) < hoy
            return (
              <li key={imp._id} className="flex items-center gap-4 py-2.5 text-sm">
                <span className="flex-1 min-w-0">
                  <span className="block text-slate-700 first-letter:uppercase">{imp.tipo} {imp.periodo}</span>
                  <span className={`block text-xs ${vencido ? 'font-semibold text-red-700' : 'text-slate-500'}`}>
                    {vencido ? 'Venció el' : 'Vence el'} {formatFecha(imp.vencimiento)}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-blue-500 tabular-nums">{formatPeso(imp.monto)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}