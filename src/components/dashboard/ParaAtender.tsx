import Link from 'next/link'
import { ChevronRight, FileWarning, PackageX, Wallet, type LucideIcon } from 'lucide-react'
import { ITaxRecord } from '@/types'
import { formatFecha, formatPesoEntero } from '@/lib/utils'

interface Props {
  sinStock: number
  stockBajo: number
  fiados: { total: number; clientes: number; diasMasViejo: number }
  impuestosVencidos: number
  proximoImpuesto?: ITaxRecord
  esAdmin: boolean
}

interface Aviso {
  href: string
  icono: LucideIcon
  titulo: string
  detalle: string
  nivel: 'urgente' | 'atencion' | 'ok'
}

const ESTILO = {
  urgente: 'bg-red-50 text-red-700',
  atencion: 'bg-orange-50 text-orange-700',
  ok: 'bg-emerald-50 text-emerald-700',
}

export default function ParaAtender({ sinStock, stockBajo, fiados, impuestosVencidos, proximoImpuesto, esAdmin }: Props) {
  const conPoco = stockBajo - sinStock
  const avisos: Aviso[] = [
    {
      href: '/dashboard/stock',
      icono: PackageX,
      titulo: sinStock > 0 ? `${sinStock} sin stock` : stockBajo > 0 ? `${stockBajo} con stock bajo` : 'Stock en orden',
      detalle: sinStock > 0 ? `y ${conPoco} en el mínimo o por debajo` : stockBajo > 0 ? 'en el mínimo o por debajo' : 'nada por reponer',
      nivel: sinStock > 0 ? 'urgente' : stockBajo > 0 ? 'atencion' : 'ok',
    },
    {
      href: '/dashboard/fiados',
      icono: Wallet,
      titulo: fiados.total > 0 ? `${formatPesoEntero(fiados.total)} en fiados` : 'Sin fiados pendientes',
      detalle: fiados.total > 0
        ? `${fiados.clientes} ${fiados.clientes === 1 ? 'cliente' : 'clientes'}, el más viejo ${fiados.diasMasViejo === 0 ? 'de hoy' : fiados.diasMasViejo === 1 ? 'de hace 1 día' : `de hace ${fiados.diasMasViejo} días`}`
        : 'nadie te debe',
      nivel: fiados.total > 0 ? 'atencion' : 'ok',
    },
  ]
  avisos.push({
    // El módulo Impuestos es de admin: al vendedor lo lleva al detalle de esta misma pantalla
    href: esAdmin ? '/dashboard/impuestos' : '#impuestos',
    icono: FileWarning,
    titulo: impuestosVencidos > 0
      ? `${impuestosVencidos} ${impuestosVencidos === 1 ? 'impuesto vencido' : 'impuestos vencidos'}`
      : proximoImpuesto ? `${proximoImpuesto.tipo} por pagar` : 'Impuestos al día',
    detalle: impuestosVencidos > 0
      ? 'sin marcar como pagado'
      : proximoImpuesto ? `${formatPesoEntero(proximoImpuesto.monto)}, vence el ${formatFecha(proximoImpuesto.vencimiento)}` : 'ninguno pendiente cargado',
    nivel: impuestosVencidos > 0 ? 'urgente' : proximoImpuesto ? 'atencion' : 'ok',
  })

  return (
    <section aria-label="Para atender" className="grid grid-cols-1 md:grid-flow-col md:auto-cols-fr gap-4">
      {avisos.map(function (a) {
        const Icono = a.icono
        return (
          <Link key={a.href} href={a.href} className="group bg-white rounded-3xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3 min-w-0">
            <span className={`w-10 h-10 shrink-0 rounded-xl grid place-items-center ${ESTILO[a.nivel]}`}>
              <Icono size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-blue-500">{a.titulo}</span>
              <span className="block text-xs text-slate-500">{a.detalle}</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-slate-400 group-hover:text-orange-600 transition-colors" aria-hidden="true" />
          </Link>
        )
      })}
    </section>
  )
}
