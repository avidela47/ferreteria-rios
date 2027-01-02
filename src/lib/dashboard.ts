// Cálculos del dashboard sobre ventas agrupadas por día (fechas 'YYYY-MM-DD' de Argentina).

const DIA_MS = 24 * 60 * 60 * 1000

export interface VentaDia {
  fecha: string
  total: number
  ganancia: number
}

function sumarDias(fechaISO: string, dias: number): string {
  return new Date(Date.parse(fechaISO + 'T00:00:00Z') + dias * DIA_MS).toISOString().slice(0, 10)
}

/** Últimos n días terminando en hoy, con 0 en los días sin ventas */
export function serieUltimosDias(porDia: Map<string, { total: number; ganancia: number }>, hoyISO: string, n: number): VentaDia[] {
  const serie: VentaDia[] = []
  for (let i = n - 1; i >= 0; i--) {
    const fecha = sumarDias(hoyISO, -i)
    const v = porDia.get(fecha)
    serie.push({ fecha, total: v?.total ?? 0, ganancia: v?.ganancia ?? 0 })
  }
  return serie
}

/**
 * Cuánto se vende en promedio un día como hoy (los últimos 4 sábados, lunes, etc.).
 * Los días sin ventas no cuentan: son feriados o días cerrados. null si no hay ninguno.
 */
export function promedioMismoDia(porDia: Map<string, { total: number }>, hoyISO: string): number | null {
  const totales = [7, 14, 21, 28]
    .map((d) => porDia.get(sumarDias(hoyISO, -d))?.total ?? 0)
    .filter((t) => t > 0)
  if (totales.length === 0) return null
  return totales.reduce((a, b) => a + b, 0) / totales.length
}

export interface Equilibrio {
  /** 0 si no hay gastos fijos cargados; null si hay gastos pero todavía ninguna ganancia para calcularlo */
  puntoEquilibrio: number | null
  gastosFijos: number
  margen: number
}

/** Punto de equilibrio del mes (gastos fijos / margen), solo con lo cargado este mes: no se estima nada */
export function calcularEquilibrio(mes: { ventas: number; ganancia: number; gastosFijos: number }): Equilibrio {
  const margen = mes.ventas > 0 && mes.ganancia > 0 ? mes.ganancia / mes.ventas : 0
  const gastosFijos = Math.max(mes.gastosFijos, 0)
  const puntoEquilibrio = gastosFijos === 0 ? 0 : margen > 0 ? gastosFijos / margen : null
  return { puntoEquilibrio, gastosFijos, margen }
}
