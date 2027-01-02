import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPeso(monto: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  }).format(monto)
}

export function formatPesoEntero(monto: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(monto)
}

/** Para ejes de gráficos: $ 850, $ 45 mil, $ 1,2 M */
export function formatPesoCorto(monto: number): string {
  const num = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 1 })
  if (Math.abs(monto) >= 1_000_000) return '$\u00a0' + num(monto / 1_000_000) + '\u00a0M'
  if (Math.abs(monto) >= 1_000) return '$\u00a0' + num(monto / 1_000) + '\u00a0mil'
  return '$\u00a0' + num(monto)
}

export function formatFecha(fecha: Date | string): string {
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(fecha))
}

// Siempre en hora de Argentina: el servidor de Vercel corre en UTC y mostraba 3 horas de más
export function formatFechaHora(fecha: Date | string): string {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(fecha))
}

export function calcularMargen(precioCosto: number, precioVenta: number): number {
  if (precioCosto <= 0) return 0
  return Number((((precioVenta - precioCosto) / precioCosto) * 100).toFixed(2))
}

export function calcularPrecioVenta(precioCosto: number, margen: number): number {
  return Math.round(precioCosto * (1 + margen / 100))
}