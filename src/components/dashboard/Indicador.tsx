import { ArrowDown, ArrowUp } from 'lucide-react'

interface Props {
  titulo: string
  valor: string
  detalle: string
  /** % contra los mismos días del mes anterior */
  tendencia?: number | null
  /** En gastos, subir es malo */
  subirEsMalo?: boolean
}

export default function Indicador({ titulo, valor, detalle, tendencia, subirEsMalo = false }: Props) {
  const hay = tendencia !== null && tendencia !== undefined
  const sube = hay && tendencia >= 0
  const buena = subirEsMalo ? !sube : sube
  const Flecha = sube ? ArrowUp : ArrowDown

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm min-w-0">
      <p className="text-sm text-slate-500">{titulo}</p>
      <p className="text-xl sm:text-2xl font-bold text-blue-500 tracking-tight mt-1">{valor}</p>
      {hay && (
        <p className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full mt-2 ${buena ? 'text-emerald-700 bg-emerald-50' : 'text-red-700 bg-red-50'}`}>
          <Flecha size={12} aria-hidden="true" />
          {sube ? '+' : '−'}{Math.abs(tendencia).toLocaleString('es-AR', { maximumFractionDigits: 1 })}%
        </p>
      )}
      <p className="text-xs text-slate-500 mt-1.5">{detalle}</p>
    </div>
  )
}
