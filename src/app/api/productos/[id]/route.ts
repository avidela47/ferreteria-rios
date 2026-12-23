import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db/mongoose'
import { checkAuth } from '@/lib/api-auth'
import Product from '@/models/Product'
import { calcularMargen } from '@/lib/utils'
import { esAdmin } from '@/lib/permisos'
import { liberarCodigoDeInactivos } from '@/lib/codigos'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { error } = await checkAuth()
    if (error) return error

    await connectDB()
    const { id } = await params
    const producto = await Product.findById(id)
      .populate('categoria', 'nombre')
      .populate('proveedor', 'nombre')

    if (!producto) {
      return NextResponse.json({ ok: false, error: 'Producto no encontrado' }, { status: 404 })
    }

    return NextResponse.json({ ok: true, data: producto })
  } catch (error) {
    console.error('GET /api/productos/[id]', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await esAdmin())) {
      return NextResponse.json({ ok: false, error: 'No tenés permiso para esta acción' }, { status: 403 })
    }

    await connectDB()
    const { id } = await params
    const body = await req.json()

    if (body.precioCosto && body.precioVenta) {
      body.margen = calcularMargen(
        Number(body.precioCosto),
        Number(body.precioVenta)
      )
    }

    if (typeof body.codigo === 'string') {
      await liberarCodigoDeInactivos(body.codigo, id)
    }

    const producto = await Product.findByIdAndUpdate(
      id,
      { $set: body },
      { new: true, runValidators: true }
    )

    if (!producto) {
      return NextResponse.json({ ok: false, error: 'Producto no encontrado' }, { status: 404 })
    }

    return NextResponse.json({
      ok: true,
      data: producto,
      mensaje: 'Producto actualizado correctamente',
    })
  } catch (error: unknown) {
    console.error('PUT /api/productos/[id]', error)
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      return NextResponse.json(
        { ok: false, error: 'Ya existe un producto con ese código' },
        { status: 400 }
      )
    }
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await esAdmin())) {
      return NextResponse.json({ ok: false, error: 'No tenés permiso para esta acción' }, { status: 403 })
    }

    await connectDB()
    const { id } = await params

    const producto = await Product.findById(id)

    if (!producto) {
      return NextResponse.json({ ok: false, error: 'Producto no encontrado' }, { status: 404 })
    }

    await Product.findByIdAndUpdate(
      id,
      {
        activo: false,
        codigo: producto.codigo ? producto.codigo + '_ELIMINADO_' + Date.now() : '',
      },
      { new: true }
    )

    return NextResponse.json({
      ok: true,
      mensaje: 'Producto eliminado correctamente',
    })
  } catch (error) {
    console.error('DELETE /api/productos/[id]', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}