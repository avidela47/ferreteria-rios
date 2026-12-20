// Periodos de reporte en hora de Argentina (UTC-3, sin horario de verano).
// La semana del negocio va de SABADO a VIERNES (el sabado se hace el control).

export type TipoPeriodo = 'dia' | 'semana' | 'mes'

const OFFSET_ARG_MS = 3 * 60 * 60 * 1000
const DIA_MS = 24 * 60 * 60 * 1000

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

export function esTipoPeriodo(valor: string | null): valor is TipoPeriodo {
  return valor === 'dia' || valor === 'semana' || valor === 'mes'
}

// Fecha calendario (medianoche UTC) a partir de 'YYYY-MM-DD'
function parseISO(fechaISO: string): Date {
  const [y, m, d] = fechaISO.split('-').map(Number)
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1))
}

function toISO(fecha: Date): string {
  const y = fecha.getUTCFullYear()
  const m = String(fecha.getUTCMonth() + 1).padStart(2, '0')
  const d = String(fecha.getUTCDate()).padStart(2, '0')
  return y + '-' + m + '-' + d
}

function corta(fecha: Date): string {
  return String(fecha.getUTCDate()).padStart(2, '0') + '/' + String(fecha.getUTCMonth() + 1).padStart(2, '0')
}

function larga(fecha: Date): string {
  return corta(fecha) + '/' + fecha.getUTCFullYear()
}

export function fechaISOValida(fechaISO: string | null): fechaISO is string {
  return !!fechaISO && /^\d{4}-\d{2}-\d{2}$/.test(fechaISO)
}

/** Hoy en Argentina, como 'YYYY-MM-DD' */
export function hoyArgISO(): string {
  return toISO(new Date(Date.now() - OFFSET_ARG_MS))
}

/** Fecha calendario de Argentina ('YYYY-MM-DD') de un instante */
export function fechaArgISO(instante: Date | string): string {
  return toISO(new Date(new Date(instante).getTime() - OFFSET_ARG_MS))
}

/**
 * Fecha inicial para ver bajas/reportes semanales: si hoy es sabado (dia de control),
 * abre la semana que termino ayer (sab a vie); si no, la semana en curso.
 */
export function fechaInicialSemana(): string {
  const hoy = parseISO(hoyArgISO())
  if (hoy.getUTCDay() === 6) return toISO(new Date(hoy.getTime() - DIA_MS))
  return toISO(hoy)
}

export function nombreDia(fechaISO: string): string {
  return DIAS[parseISO(fechaISO).getUTCDay()]
}

export function fechaCorta(fechaISO: string): string {
  return corta(parseISO(fechaISO))
}

export interface RangoPeriodo {
  /** Instante de inicio (incluido), para filtrar createdAt */
  desde: Date
  /** Instante de fin (excluido) */
  hasta: Date
  /** Primer dia del periodo 'YYYY-MM-DD' */
  inicioISO: string
  /** Ultimo dia del periodo 'YYYY-MM-DD' */
  finISO: string
  /** Texto para mostrar, ej: 'Semana del sáb 13/12 al vie 19/12/2026' */
  etiqueta: string
}

export function rangoPeriodo(tipo: TipoPeriodo, fechaISO: string): RangoPeriodo {
  const base = parseISO(fechaISO)
  let inicio: Date
  let finExcl: Date

  if (tipo === 'dia') {
    inicio = base
    finExcl = new Date(base.getTime() + DIA_MS)
  } else if (tipo === 'semana') {
    // Retroceder hasta el sabado (getUTCDay: 6 = sabado)
    const retroceso = (base.getUTCDay() + 1) % 7
    inicio = new Date(base.getTime() - retroceso * DIA_MS)
    finExcl = new Date(inicio.getTime() + 7 * DIA_MS)
  } else {
    inicio = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), 1))
    finExcl = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 1))
  }

  const ultimo = new Date(finExcl.getTime() - DIA_MS)

  let etiqueta: string
  if (tipo === 'dia') {
    etiqueta = DIAS[inicio.getUTCDay()] + ' ' + larga(inicio)
  } else if (tipo === 'semana') {
    etiqueta = 'Semana del sáb ' + corta(inicio) + ' al vie ' + larga(ultimo)
  } else {
    etiqueta = MESES[inicio.getUTCMonth()] + ' ' + inicio.getUTCFullYear()
  }

  return {
    desde: new Date(inicio.getTime() + OFFSET_ARG_MS),
    hasta: new Date(finExcl.getTime() + OFFSET_ARG_MS),
    inicioISO: toISO(inicio),
    finISO: toISO(ultimo),
    etiqueta,
  }
}

/** Corre el periodo hacia atras (-1) o adelante (+1) y devuelve una fecha dentro del nuevo periodo */
export function moverPeriodo(tipo: TipoPeriodo, fechaISO: string, delta: number): string {
  const base = parseISO(fechaISO)
  if (tipo === 'dia') return toISO(new Date(base.getTime() + delta * DIA_MS))
  if (tipo === 'semana') return toISO(new Date(base.getTime() + delta * 7 * DIA_MS))
  return toISO(new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + delta, 1)))
}

/** Lista de dias 'YYYY-MM-DD' del periodo */
export function diasDelPeriodo(rango: RangoPeriodo): string[] {
  const dias: string[] = []
  let d = parseISO(rango.inicioISO)
  const fin = parseISO(rango.finISO)
  while (d.getTime() <= fin.getTime()) {
    dias.push(toISO(d))
    d = new Date(d.getTime() + DIA_MS)
  }
  return dias
}
