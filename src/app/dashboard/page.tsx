import Link from 'next/link'
import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { IDashboard } from '@/types'
import { GET } from '@/app/api/dashboard/route'
import { formatPesoEntero } from '@/lib/utils'
import { moverPeriodo, nombreDia, rangoPeriodo } from '@/lib/periodos'
import VentasHoyPanel from '@/components/dashboard/VentasHoyPanel'
import Indicador from '@/components/dashboard/Indicador'
import ParaAtender from '@/components/dashboard/ParaAtender'
import CajaCard from '@/components/dashboard/CajaCard'
import PuntoEquilibrioCard from '@/components/dashboard/PuntoEquilibrioCard'
import CierreMesAnterior from '@/components/dashboard/CierreMesAnterior'
import VentasChart from '@/components/dashboard/VentasChart'
import MasVendidos from '@/components/dashboard/MasVendidos'
import StockBajoTable from '@/components/dashboard/StockBajoTable'
import UltimasVentas from '@/components/dashboard/UltimasVentas'
import BajasStockCard from '@/components/dashboard/BajasStockCard'
import ImpuestosPendientes from '@/components/dashboard/ImpuestosPendientes'

async function getDashboard(): Promise<IDashboard | null> {
  try {
    // Se llama directo, sin pasar por la red, para que valga la sesión de quien mira la página
    const res = await GET()
    const json = await res.json()
    return json.data ?? null
  } catch {
    return null
  }
}

function nombreMes(fechaISO: string): string {
  return rangoPeriodo('mes', fechaISO).etiqueta.split(' ')[0].toLowerCase()
}

export default async function DashboardPage() {
  const session = await auth()
  if (!session) redirect('/login')

  const data = await getDashboard()
  const esAdmin = session.user?.rol === 'admin'

  if (!data) {
    return (
      <div className="p-4 sm:p-6 space-y-5">
        <h1 className="text-2xl font-bold text-blue-500">Hola, {session.user?.nombre}</h1>
        <p role="alert" className="bg-red-50 text-red-700 rounded-2xl px-4 py-3 text-sm">
          No se pudieron cargar los números del negocio. Recargá la página en un momento.
        </p>
        <CajaCard />
      </div>
    )
  }

  const mesPasado = nombreMes(moverPeriodo('mes', data.fecha, -1))
  const diaDelMes = Number(data.fecha.slice(8))
  // Con un solo día no hay línea que dibujar
  const hayProgreso = data.ventasMes > 0 && diaDelMes > 1
  // Sin nada cargado todavía, "-100%" no dice nada: se muestra solo cuando hay con qué comparar
  const tendenciaVentas = data.ventasMes > 0 ? data.tendenciaVentasMes : null
  const tendenciaGastos = data.gastosMes > 0 ? data.tendenciaGastosMes : null

  return (
    <div className="p-4 sm:p-6 space-y-5 min-h-screen">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-blue-500">Hola, {session.user?.nombre}</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            {nombreDia(data.fecha)} {diaDelMes} de {nombreMes(data.fecha)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/ventas-dia" className="bg-white text-blue-500 hover:bg-slate-50 px-4 py-2 rounded-xl text-sm font-semibold shadow-sm transition-colors">
            Ventas del día
          </Link>
          <Link href="/dashboard/ventas" className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-colors">
            Ir a vender
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <div className="xl:col-span-3 min-w-0">
          <VentasHoyPanel
            hoy={data.fecha}
            ventasHoy={data.ventasHoy}
            gananciaHoy={data.gananciaHoy}
            cantidad={data.cantidadVentasHoy}
            promedioDia={data.promedioDiaHabitual}
            dias={data.ventasPorDia}
          />
        </div>
        <div className="xl:col-span-2 min-w-0 grid grid-cols-2 gap-4">
          <Indicador titulo="Ventas de la semana" valor={formatPesoEntero(data.ventasSemana)} detalle={`${formatPesoEntero(data.ventasSemanaPasada)} la pasada (sáb a vie)`} />
          <Indicador
            titulo="Ventas del mes"
            valor={formatPesoEntero(data.ventasMes)}
            tendencia={tendenciaVentas}
            detalle={data.mesAnterior.ventasMismaAltura > 0
              ? `${formatPesoEntero(data.mesAnterior.ventasMismaAltura)} en ${mesPasado} a esta altura`
              : `sin ventas en ${mesPasado} a esta altura`}
          />
          <Indicador titulo="Ganancia del mes" valor={formatPesoEntero(data.gananciaMes)} detalle="antes de gastos e impuestos" />
          <Indicador
            titulo="Gastos del mes"
            valor={formatPesoEntero(data.gastosMes)}
            tendencia={tendenciaGastos}
            subirEsMalo
            detalle="con impuestos, sin mercadería"
          />
        </div>
      </div>

      <ParaAtender
        sinStock={data.sinStockTotal}
        stockBajo={data.stockBajoTotal}
        fiados={data.fiadosPendientes}
        impuestosVencidos={data.impuestosVencidos}
        proximoImpuesto={data.impuestosPendientes[0]}
        esAdmin={esAdmin}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <CajaCard />
        <div className="space-y-5 min-w-0">
          {data.puntoEquilibrio != null ? (
            <PuntoEquilibrioCard
              puntoEquilibrio={data.puntoEquilibrio}
              ventasMes={data.ventasMes}
              gananciaMes={data.gananciaMes}
              gastosFijos={data.gastosRecurrentesMes ?? 0}
              margenBrutoPromedio={data.margenBrutoPromedio ?? 0}
            />
          ) : (
            <CierreMesAnterior mes={data.mesAnterior} nombreMes={mesPasado} />
          )}
          <ImpuestosPendientes impuestos={data.impuestosPendientes} hoy={data.fecha} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {hayProgreso && (
          <div className="lg:col-span-3 min-w-0">
            <VentasChart data={data.progresoMes ?? []} puntoEquilibrio={data.puntoEquilibrio} />
          </div>
        )}
        <div className={`min-w-0 ${hayProgreso ? 'lg:col-span-2' : 'lg:col-span-5'}`}>
          <MasVendidos productos={data.masVendidos} ancho={!hayProgreso} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <StockBajoTable productos={data.stockBajo} total={data.stockBajoTotal} />
        <div className="space-y-5">
          <UltimasVentas ventas={data.ultimasVentas} />
          <BajasStockCard
            cantidad={data.bajasMesCantidad ?? 0}
            total={data.bajasMesTotal ?? 0}
            registros={data.bajasMesRegistros ?? 0}
            ultimas={data.ultimasBajas ?? []}
          />
        </div>
      </div>
    </div>
  )
}
