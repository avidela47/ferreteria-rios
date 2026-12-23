import { NextRequest, NextResponse } from 'next/server'
import { isValidObjectId } from 'mongoose'
import connectDB from '@/lib/db/mongoose'
import Product from '@/models/Product'
import { calcularMargen } from '@/lib/utils'
import { esAdmin } from '@/lib/permisos'

function sinPermiso() {
  return NextResponse.json({ ok: false, error: 'No tenés permiso para esta acción' }, { status: 403 })
}

export async function GET() {
  try {
    if (!(await esAdmin())) return sinPermiso()

    await connectDB()
    const productos = await Product.find({ activo: true })
      .select('codigo nombre cantidad unidad precioCosto precioVenta margen')
      .lean()

    return NextResponse.json({
      ok: true,
      data: productos.map(function (p) {
        return {
          _id: String(p._id),
          codigo: p.codigo ?? '',
          nombre: p.nombre,
          cantidad: p.cantidad ?? 0,
          unidad: p.unidad ?? '',
          precioCosto: p.precioCosto ?? 0,
          precioVenta: p.precioVenta ?? 0,
          margenGuardado: p.margen ?? 0,
        }
      }),
    })
  } catch (error) {
    console.error('GET /api/productos/margenes', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}

// Guarda el precio decidido para un producto. Solo se aplica si el costo y el precio
// siguen siendo los que se veían en pantalla.
export async function PATCH(req: NextRequest) {
  try {
    if (!(await esAdmin())) return sinPermiso()

    const { id, precioVenta, costoVisto, precioVisto } = await req.json()

    if (typeof id !== 'string' || !isValidObjectId(id) || typeof costoVisto !== 'number' || typeof precioVisto !== 'number') {
      return NextResponse.json({ ok: false, error: 'Datos inválidos' }, { status: 400 })
    }
    if (typeof precioVenta !== 'number' || !Number.isFinite(precioVenta) || precioVenta <= 0) {
      return NextResponse.json({ ok: false, error: 'El precio tiene que ser mayor a 0' }, { status: 400 })
    }

    await connectDB()
    const margen = calcularMargen(costoVisto, precioVenta)
    const producto = await Product.findOneAndUpdate(
      { _id: id, activo: true, precioCosto: costoVisto, precioVenta: precioVisto },
      { $set: { precioVenta, margen } },
      { new: true }
    )

    if (!producto) {
      return NextResponse.json(
        { ok: false, error: 'El producto cambió en Stock mientras revisabas. No se modificó nada; ya actualicé la lista.' },
        { status: 409 }
      )
    }

    return NextResponse.json({ ok: true, data: { precioVenta, margenGuardado: margen } })
  } catch (error) {
    console.error('PATCH /api/productos/margenes', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}
