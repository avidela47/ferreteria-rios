import { ISale } from '@/types'
import { formatPeso, formatFechaHora } from '@/lib/utils'
import Link from 'next/link'
import { ShoppingCart } from 'lucide-react'

interface Props {
  ventas: ISale[]
}

export default function UltimasVentas({ ventas }: Props) {
  return (
    <div className="bg-white rounded-3xl shadow-sm hover:shadow-md transition-shadow duration-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="bg-marca-claro text-marca p-1.5 rounded-xl">
            <ShoppingCart size={16} />
          </div>
          <h2 className="font-bold text-blue-500">Últimas ventas</h2>
        </div>
        <Link href="/dashboard/ventas" className="text-xs font-semibold text-orange-600 hover:text-orange-700 hover:underline cursor-pointer">
          Ver todo
        </Link>
      </div>

      {ventas.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-6">No hay ventas registradas</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {ventas.map((v) => (
            <li key={v._id} className="flex items-center gap-4 py-2.5 text-sm">
              <span className="flex-1 min-w-0">
                <span className="block text-slate-700">{v.cliente}</span>
                <span className="block text-xs text-slate-500">#{v.numero} · {formatFechaHora(v.createdAt)}</span>
              </span>
              <span className="shrink-0 font-semibold text-blue-500 tabular-nums">{formatPeso(v.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}