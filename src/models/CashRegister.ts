import mongoose, { Schema, Document } from 'mongoose'

export interface IEgresoCaja {
  monto: number
  motivo: string
  usuario: string
  hora: Date
}

export interface ICashRegisterDocument extends Document {
  fecha: string
  montoInicial: number
  usuarioApertura: string
  horaApertura: Date
  estado: 'abierta' | 'cerrada'
  efectivoVentas: number
  otrosVentas: number
  efectivoFinal: number
  egresos: IEgresoCaja[]
  egresosTotal: number
  otrosFinal: number
  efectivoEsperado: number | null
  efectivoContado: number | null
  retiro: number
  diferencia: number | null
  efectivoQueda: number | null
  usuarioCierre: string
  horaCierre: Date | null
  nota: string
  createdAt: Date
  updatedAt: Date
}

const CashRegisterSchema = new Schema<ICashRegisterDocument>(
  {
    fecha: { type: String, required: true },
    montoInicial: { type: Number, required: true, default: 0 },
    usuarioApertura: { type: String, default: '' },
    horaApertura: { type: Date, default: Date.now },
    estado: { type: String, enum: ['abierta', 'cerrada'], default: 'abierta' },
    efectivoVentas: { type: Number, default: 0 },
    otrosVentas: { type: Number, default: 0 },
    efectivoFinal: { type: Number, default: 0 },
    // Salidas de plata de la caja durante el día (no son gastos del negocio)
    egresos: {
      type: [
        {
          monto: { type: Number, required: true },
          motivo: { type: String, default: '' },
          usuario: { type: String, default: '' },
          hora: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    egresosTotal: { type: Number, default: 0 },
    otrosFinal: { type: Number, default: 0 },
    efectivoEsperado: { type: Number, default: null },
    efectivoContado: { type: Number, default: null },
    retiro: { type: Number, default: 0 },
    diferencia: { type: Number, default: null },
    efectivoQueda: { type: Number, default: null },
    usuarioCierre: { type: String, default: '' },
    horaCierre: { type: Date, default: null },
    nota: { type: String, default: '' },
  },
  { timestamps: true }
)

export default mongoose.models.CashRegister ||
  mongoose.model<ICashRegisterDocument>('CashRegister', CashRegisterSchema)