import { IDashboard } from '@/types'
import { formatPesoEntero } from '@/lib/utils'

interface Props {
  mes: IDashboard['mesAnterior']
  nombreMes: string
}

// Ocupa el lugar del punto de equilibrio mientras el mes nuevo no tiene ventas para calcularlo
export default function CierreMesAnterior({ mes, nombreMes }: Props) {
  const neto = mes.ganancia - mes.gastosFijos
  const filas = [
    { nombre: 'Vendiste', valor: mes.ventas },
    { nombre: 'Ganancia sobre la mercadería', valor: mes.ganancia },
    { nombre: 'Gastos fijos e impuestos', valor: mes.gastosFijos },
  ]

  return (
    <div className="bg-white rounded-3xl shadow-sm p-5">
      <h2 className="font-bold text-blue-500">Así cerró {nombreMes}</h2>
      <p className="text-xs text-slate-500 mt-1">
        El punto de equilibrio de este mes aparece acá con la primera venta.
      </p>

      {mes.ventas > 0 ? (
        <>
          <dl className="mt-4 divide-y divide-slate-100">
            {filas.map(function (f) {
              return (
                <div key={f.nombre} className="flex justify-between gap-4 py-2.5 text-sm">
                  <dt className="text-slate-600">{f.nombre}</dt>
                  <dd className="font-semibold text-blue-500 tabular-nums">{formatPesoEntero(f.valor)}</dd>
                </div>
              )
            })}
            <div className="flex justify-between gap-4 pt-3 text-sm">
              <dt className="font-semibold text-blue-500">{neto >= 0 ? 'Quedó después de los fijos' : 'Faltó para cubrir los fijos'}</dt>
              <dd className={`text-lg font-bold tabular-nums ${neto >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>{formatPesoEntero(Math.abs(neto))}</dd>
            </div>
          </dl>
          {mes.puntoEquilibrio !== null && (
            <p className="mt-4 bg-marca-claro text-marca text-sm rounded-2xl px-4 py-3">
              Necesitabas vender {formatPesoEntero(mes.puntoEquilibrio)} para quedar a mano. Tomalo como referencia para arrancar.
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-slate-500 py-6">No hay ventas registradas en {nombreMes}.</p>
      )}
    </div>
  )
}
