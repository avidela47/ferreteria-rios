import { IDashboard } from '@/types'
import { formatPesoEntero } from '@/lib/utils'

export default function MasVendidos({ productos, ancho = false }: { productos: IDashboard['masVendidos']; ancho?: boolean }) {
  const mayor = productos[0]?.total || 1

  return (
    <div className="h-full bg-white rounded-3xl shadow-sm p-5">
      <h2 className="font-bold text-blue-500">Lo que más vendés</h2>
      <p className="text-xs text-slate-500 mb-4">Por plata vendida, últimos 30 días</p>

      {productos.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-6">Todavía no hay ventas en los últimos 30 días</p>
      ) : (
        <ol className={ancho ? 'grid lg:grid-cols-2 gap-x-10 gap-y-4' : 'space-y-3'}>
          {productos.map(function (p) {
            return (
              <li key={p._id} className="min-w-0">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-slate-700" title={p.nombre}>{p.nombre}</span>
                  <span className="shrink-0 font-semibold text-blue-500 tabular-nums">{formatPesoEntero(p.total)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-marca-claro mt-1.5">
                  <div className="h-full rounded-full bg-marca" style={{ width: Math.max((p.total / mayor) * 100, 2) + '%' }} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {p.vendidos.toLocaleString('es-AR')} {p.unidad} vendidos
                  {p.stock !== null && (
                    <span className={p.reponer ? 'font-semibold text-red-700' : ''}>
                      {p.stock <= 0 ? ' · sin stock' : ` · quedan ${p.stock.toLocaleString('es-AR')}`}
                    </span>
                  )}
                </p>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
