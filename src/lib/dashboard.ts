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

interface NumerosMes {
  ventas: number
  ganancia: number
  gastosFijos: number
}

export interface Equilibrio {
  puntoEquilibrio: number
  gastosFijos: number
  margen: number
  /** El mes todavía no tiene ventas con ganancia: se usó el margen del mes anterior */
  margenEstimado: boolean
  /** El mes todavía no tiene gastos fijos cargados: se usaron los del mes anterior */
  fijosEstimados: boolean
}

/**
 * Punto de equilibrio del mes (gastos fijos / margen). Lo que el mes en curso todavía no tiene
 * se completa con el mes anterior, para que la barra se vea desde el día 1.
 * null si no hay datos ni en este mes ni en el anterior.
 */
export function calcularEquilibrio(mes: NumerosMes, anterior: NumerosMes): Equilibrio | null {
  const margenDe = (m: NumerosMes) => (m.ventas > 0 && m.ganancia > 0 ? m.ganancia / m.ventas : 0)
  const margenEstimado = margenDe(mes) === 0
  const fijosEstimados = mes.gastosFijos <= 0
  const margen = margenEstimado ? margenDe(anterior) : margenDe(mes)
  const gastosFijos = fijosEstimados ? anterior.gastosFijos : mes.gastosFijos
  if (margen <= 0 || gastosFijos <= 0) return null
  return { puntoEquilibrio: gastosFijos / margen, gastosFijos, margen, margenEstimado, fijosEstimados }
}
