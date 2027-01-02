import type { Equilibrio } from '@/lib/dashboard'
import { formatPeso } from '@/lib/utils'

interface Props {
  equilibrio: Equilibrio
  ventasMes: number
  gananciaMes: number
}

/**
 * Barra del punto de equilibrio dividida en tramos:
 *  1) Gastos fijos (naranja)
 *  2) Costo de la mercadería vendida hasta llegar al punto de equilibrio (azul)
 *  3) Ganancia: lo que se facture por encima del punto de equilibrio (verde)
 *
 * El punto de equilibrio ya es gastos fijos + costo de mercadería de esas ventas
 * (PE = fijos / margen, y PE - fijos = costo), así que no se suma nada dos veces.
 */
export default function PuntoEquilibrioCard({ equilibrio, ventasMes, gananciaMes }: Props) {
  const { puntoEquilibrio, gastosFijos, margen } = equilibrio

  // Falta un dato del mes: se muestra lo que hay, en cero si no hay nada, sin estimar
  if (gastosFijos === 0 || puntoEquilibrio === null) {
    const sinGastos = gastosFijos === 0
    return (
      <div className="bg-white rounded-3xl shadow-sm p-5">
        <h3 className="text-sm font-bold text-blue-500 mb-2">Punto de equilibrio del mes</h3>
        <p className="text-2xl font-bold text-blue-500">{formatPeso(0)}</p>
        <div className="mt-3 h-4 bg-slate-100 rounded-full" />
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-orange-500" />
            Gastos cargados {formatPeso(gastosFijos)}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-marca" />
            Ventas {formatPeso(ventasMes)}
          </span>
        </div>
        <p className="text-xs font-medium mt-2 text-slate-600">
          {sinGastos && ventasMes === 0 && 'Empieza a calcularse cuando cargues gastos fijos y ventas de este mes.'}
          {sinGastos && ventasMes > 0 && 'Ya hay ventas, pero faltan los gastos fijos de este mes. Cargalos en Gastos, marcados como recurrentes.'}
          {!sinGastos && 'Ya hay gastos fijos. Se calcula cuando haya ventas con ganancia este mes.'}
        </p>
      </div>
    )
  }

  const pe = puntoEquilibrio
  const fijos = Math.min(Math.max(gastosFijos, 0), pe)
  const costoMercaderia = pe - fijos
  const escala = Math.max(pe, ventasMes, 1)

  const cubiertoFijos = Math.min(ventasMes, fijos)
  const cubiertoMercaderia = Math.min(Math.max(ventasMes - fijos, 0), costoMercaderia)
  const excedente = Math.max(ventasMes - pe, 0)
  const gananciaNeta = gananciaMes - gastosFijos

  const pct = (v: number) => `${(v / escala) * 100}%`

  let estado: { texto: string; color: string }
  if (ventasMes < fijos) {
    estado = {
      texto: `Te faltan ${formatPeso(fijos - ventasMes)} para cubrir los gastos fijos`,
      color: 'text-orange-700',
    }
  } else if (ventasMes < pe) {
    estado = {
      texto: `✓ Cubriste los gastos fijos. Te faltan ${formatPeso(pe - ventasMes)} para cubrir el costo de la mercadería`,
      color: 'text-marca',
    }
  } else {
    estado = {
      texto: `✓ Cubriste gastos y mercadería. Ganancia neta del mes: ${formatPeso(gananciaNeta)}`,
      color: 'text-emerald-700',
    }
  }

  return (
    <div className="bg-white rounded-3xl shadow-sm hover:shadow-md transition-shadow duration-200 p-5">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-bold text-blue-500">Punto de equilibrio del mes</h3>
        <span className="text-xs text-slate-500 bg-slate-50 px-2.5 py-1 rounded-full font-medium">
          Margen bruto promedio: {(margen * 100).toFixed(1)}%
        </span>
      </div>
      <p className="text-2xl font-bold text-blue-500">{formatPeso(pe)}</p>
      <p className="text-xs text-slate-500 mt-1">
        Necesitás facturar esto para cubrir tus gastos fijos ({formatPeso(gastosFijos)}) y el costo de la mercadería ({formatPeso(costoMercaderia)}) este mes
      </p>

      {/* Barra por tramos: el fondo claro muestra cada tramo, el color fuerte lo que ya se cubrió */}
      <div className="mt-3 relative h-4 bg-slate-100 rounded-full overflow-hidden flex">
        <div className="h-full bg-orange-100" style={{ width: pct(fijos) }} />
        <div className="h-full bg-marca-claro" style={{ width: pct(costoMercaderia) }} />
        <div className="h-full bg-emerald-100" style={{ width: pct(escala - pe) }} />
        <div className="absolute inset-0 flex">
          <div className="h-full bg-orange-500 transition-all" style={{ width: pct(cubiertoFijos) }} />
          <div className="h-full bg-marca transition-all" style={{ width: pct(cubiertoMercaderia) }} />
          <div className="h-full bg-emerald-500 transition-all" style={{ width: pct(excedente) }} />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-orange-500" />
          Gastos {formatPeso(cubiertoFijos)} / {formatPeso(fijos)}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-marca" />
          Mercadería {formatPeso(cubiertoMercaderia)} / {formatPeso(costoMercaderia)}
        </span>
        {excedente > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Ganancia {formatPeso(gananciaNeta)}
          </span>
        )}
      </div>

      <p className={`text-xs font-medium mt-2 ${estado.color}`}>{estado.texto}</p>
      <p className="text-xs text-slate-500 mt-0.5">
        Facturaste {formatPeso(ventasMes)} de {formatPeso(pe)} necesarios
      </p>
    </div>
  )
}
