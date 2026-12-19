import mongoose, { Schema, Document } from 'mongoose'

export interface IQuoteItem {
  codigo: string
  descripcion: string
  cantidad: number
  nuevo: boolean
}

export interface IQuoteRequestDocument extends Document {
  numero: number
  proveedor: mongoose.Types.ObjectId
  items: IQuoteItem[]
  nota: string
  estado: 'pendiente' | 'aprobado'
  compra?: mongoose.Types.ObjectId | null
  aprobadoAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

const QuoteItemSchema = new Schema<IQuoteItem>(
  {
    codigo: { type: String, default: '' },
    descripcion: { type: String, required: true },
    cantidad: { type: Number, required: true },
    nuevo: { type: Boolean, default: false },
  },
  { _id: false }
)

const QuoteRequestSchema = new Schema<IQuoteRequestDocument>(
  {
    numero: { type: Number, required: true },
    proveedor: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    items: { type: [QuoteItemSchema], default: [] },
    nota: { type: String, default: '' },
    estado: { type: String, enum: ['pendiente', 'aprobado'], default: 'pendiente' },
    compra: { type: Schema.Types.ObjectId, ref: 'Purchase', default: null },
    aprobadoAt: { type: Date, default: null },
  },
  { timestamps: true }
)

export default mongoose.models.QuoteRequest ||
  mongoose.model<IQuoteRequestDocument>('QuoteRequest', QuoteRequestSchema)