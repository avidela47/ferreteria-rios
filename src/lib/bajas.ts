import type { MotivoBaja } from '@/types'

export const MOTIVOS_BAJA: Record<MotivoBaja, string> = {
  rotura: 'Rotura',
  uso_interno: 'Uso interno',
  perdida: 'Pérdida / robo',
  error_carga: 'Error de carga',
  otro: 'Otro',
}

/** Corrigen el stock pero no son plata perdida: la mercadería nunca existió */
export const MOTIVOS_SIN_PERDIDA: MotivoBaja[] = ['error_carga']

export function costoPerdido(baja: { motivo: string; cantidad: number; precioCosto?: number }): number {
  if ((MOTIVOS_SIN_PERDIDA as string[]).includes(baja.motivo)) return 0
  return baja.cantidad * (baja.precioCosto ?? 0)
}
