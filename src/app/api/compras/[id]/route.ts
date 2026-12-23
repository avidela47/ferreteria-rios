import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db/mongoose'
import Purchase from '@/models/Purchase'
import Product from '@/models/Product'
import { liberarCodigoDeInactivos } from '@/lib/codigos'
import { esAdmin } from '@/lib/permisos'
import { calcularMargen } from '@/lib/utils'
import { validarDecisiones } from '@/lib/precios-compra'
import { revisarPreciosDeCompra } from '@/lib/revision-compra'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await esAdmin())) {
      return NextResponse.json({ ok: false, error: 'No tenés permiso para esta acción' }, { status: 403 })
    }

    await connectDB()
    const { id } = await params

    const compra = await Purchase.findById(id)
      .populate('proveedor', 'nombre telefono email')

    if (!compra) {
      return NextResponse.json({ ok: false, error: 'Orden no encontrada' }, { status: 404 })
    }

    return NextResponse.json({ ok: true, data: compra })
  } catch (error) {
    console.error('GET /api/compras/[id]', error)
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

    const compra = await Purchase.findById(id)

    if (!compra) {
      return NextResponse.json({ ok: false, error: 'Orden no encontrada' }, { status: 404 })
    }

    if (compra.estado === 'cancelada' || compra.estado === 'recibida') {
      return NextResponse.json(
        { ok: false, error: 'No se puede modificar una orden cancelada o recibida' },
        { status: 400 }
      )
    }

    if (body.estado === 'recibida' && compra.estado !== 'recibida') {
      // Paso 1: validar TODO antes de tocar nada
      const codigosEnEstaCompra = new Set<string>()
      for (const item of compra.items) {
        if ((item.nuevo || !item.producto) && item.codigo) {
          if (codigosEnEstaCompra.has(item.codigo)) {
            return NextResponse.json(
              { ok: false, error: 'El código "' + item.codigo + '" (' + item.nombre + ') está repetido dentro de esta misma orden.' },
              { status: 400 }
            )
          }
          codigosEnEstaCompra.add(item.codigo)

          const existe = await Product.findOne({ codigo: item.codigo, activo: true })
          if (existe) {
            return NextResponse.json(
              { ok: false, error: 'El código "' + item.codigo + '" (' + item.nombre + ') ya existe en el stock. Corregí el código antes de recibir. No se modificó nada.' },
              { status: 400 }
            )
          }
        }
      }

      // Cada producto que aumentó o es nuevo necesita un precio elegido por el usuario
      const { lineas, productos } = await revisarPreciosDeCompra(compra)
      const decisiones = validarDecisiones(lineas, body.precios)
      if (!decisiones.ok) {
        return NextResponse.json({ ok: false, error: decisiones.error }, { status: 409 })
      }

      // Paso 2: recién ahora, todo validado, se crea/actualiza de verdad
      for (const item of compra.items) {
        const precioElegido = decisiones.precios.get(String(item._id))
        if (item.nuevo || !item.producto) {
          const precioVenta = precioElegido ?? item.precioCosto
          await liberarCodigoDeInactivos(item.codigo)
          const nuevoProducto = await Product.create({
            codigo: item.codigo || '',
            nombre: item.nombre,
            cantidad: item.cantidad,
            stockMinimo: 5,
            unidad: 'u.',
            precioCosto: item.precioCosto,
            precioVenta,
            margen: calcularMargen(item.precioCosto, precioVenta),
            categoria: null,
            proveedor: compra.proveedor,
            activo: true,
          })
          item.producto = nuevoProducto._id
        } else {
          const cambios: Record<string, number> = { precioCosto: item.precioCosto }
          if (precioElegido !== undefined) cambios.precioVenta = precioElegido
          const precioVenta = precioElegido ?? productos.get(String(item.producto))?.precioVenta
          if (precioVenta !== undefined) cambios.margen = calcularMargen(item.precioCosto, precioVenta)
          await Product.findByIdAndUpdate(item.producto, {
            $inc: { cantidad: item.cantidad },
            $set: cambios,
          })
        }
      }
      await compra.save()
    }

    const compraActualizada = await Purchase.findByIdAndUpdate(
      id,
      { $set: body.estado === 'recibida' ? { estado: 'recibida' } : body },
      { new: true }
    ).populate('proveedor', 'nombre telefono email')

    return NextResponse.json({
      ok: true,
      data: compraActualizada,
      mensaje: body.estado === 'recibida'
        ? 'Orden recibida — stock actualizado correctamente'
        : 'Orden actualizada correctamente',
    })
  } catch (error: unknown) {
    console.error('PUT /api/compras/[id]', error)
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      return NextResponse.json(
        { ok: false, error: 'Ya existe un producto con ese código en el stock. Corregí el código antes de recibir la orden.' },
        { status: 400 }
      )
    }
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await esAdmin())) {
      return NextResponse.json({ ok: false, error: 'No tenés permiso para esta acción' }, { status: 403 })
    }

    await connectDB()
    const { id } = await params
    const { searchParams } = new URL(req.url)
    const definitivo = searchParams.get('definitivo') === 'true'

    const compra = await Purchase.findById(id)

    if (!compra) {
      return NextResponse.json({ ok: false, error: 'Orden no encontrada' }, { status: 404 })
    }

    if (compra.estado === 'recibida') {
      return NextResponse.json(
        { ok: false, error: 'No se puede eliminar una orden ya recibida' },
        { status: 400 }
      )
    }

    if (definitivo) {
      await Purchase.findByIdAndDelete(id)
      return NextResponse.json({
        ok: true,
        mensaje: 'Orden eliminada correctamente',
      })
    }

    await Purchase.findByIdAndUpdate(id, { estado: 'cancelada' })

    return NextResponse.json({
      ok: true,
      mensaje: 'Orden cancelada correctamente',
    })
  } catch (error) {
    console.error('DELETE /api/compras/[id]', error)
    return NextResponse.json({ ok: false, error: 'Error del servidor' }, { status: 500 })
  }
}