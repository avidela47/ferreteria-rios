import Product from '@/models/Product'

/**
 * Libera un código que quedó tomado por productos INACTIVOS (borrados).
 *
 * Antes del 22/07/2026 el borrado de productos solo ponía `activo: false`
 * y dejaba el código intacto. El índice único de `codigo` sigue viendo esos
 * registros, así que crear un producto nuevo con ese código falla con
 * "Ya existe un producto con ese código", aunque en Stock no aparezca nada.
 *
 * Esta función les renombra el código a `CODIGO_ELIMINADO_timestamp`
 * (igual que hace hoy el DELETE), sin borrar el registro.
 * Devuelve cuántos productos inactivos liberó.
 */
export async function liberarCodigoDeInactivos(codigo: unknown, excluirId?: string): Promise<number> {
  const limpio = typeof codigo === 'string' ? codigo.trim() : ''
  if (!limpio) return 0

  const filtro: Record<string, unknown> = { codigo: limpio, activo: false }
  if (excluirId) filtro._id = { $ne: excluirId }

  const fantasmas = await Product.find(filtro).select('_id codigo')
  for (const p of fantasmas) {
    await Product.updateOne(
      { _id: p._id },
      { $set: { codigo: limpio + '_ELIMINADO_' + Date.now() + '_' + String(p._id).slice(-4) } }
    )
  }
  return fantasmas.length
}
