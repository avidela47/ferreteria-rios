import { IProduct } from '@/types'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'

interface Props {
  productos: IProduct[]
  total: number
}

export default function StockBajoTable({ productos, total }: Props) {
  return (
    <div className="bg-white rounded-3xl shadow-sm hover:shadow-md transition-shadow duration-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="bg-orange-50 text-orange-700 p-1.5 rounded-xl">
            <AlertTriangle size={16} />
          </div>
          <h2 className="font-bold text-blue-500">Stock bajo</h2>
          {total > productos.length && (
            <span className="text-xs text-slate-500">{productos.length} de {total}</span>
          )}
        </div>
        <Link href="/dashboard/stock" className="text-xs font-semibold text-orange-600 hover:text-orange-700 hover:underline cursor-pointer">
          Ver todo
        </Link>
      </div>

      {productos.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-6">Todo el stock está en orden</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {productos.map((p) => (
            <li key={p._id} className="flex items-center gap-4 py-2.5 text-sm">
              <span className="flex-1 min-w-0 text-slate-700">{p.nombre}</span>
              <span className="shrink-0 text-right">
                <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${p.cantidad <= 0 ? 'bg-red-50 text-red-700' : 'bg-orange-50 text-orange-800'}`}>
                  {p.cantidad <= 0 ? 'Sin stock' : `${p.cantidad} ${p.unidad}`}
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">mínimo {p.stockMinimo}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}