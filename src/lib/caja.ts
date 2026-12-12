import mongoose from 'mongoose'
import Expense from '@/models/Expense'

// Suma de los gastos pagados con plata de la caja indicada (se restan del efectivo esperado)
export async function totalGastosDeCaja(cajaId: unknown): Promise<number> {
  const r = await Expense.aggregate([
    { $match: { caja: new mongoose.Types.ObjectId(String(cajaId)), activo: true } },
    { $group: { _id: null, total: { $sum: '$monto' } } },
  ])
  return r[0]?.total ?? 0
}
