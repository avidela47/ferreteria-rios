'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { ArrowLeft, Printer } from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { formatPeso } from '@/lib/utils'
import {
  listarMargenes,
  MARGEN_MINIMO_INICIAL,
  type LineaMargen,
  type MotivoMargen,
  type ProductoMargen,
} from '@/lib/margenes'

const MOTIVOS: Record<MotivoMargen, { titulo: string; color: string }> = {
  sin_precio: { titulo: 'Sin precio', color: 'bg-red-100 text-red-700' },
  perdida: { titulo: 'A pérdida', color: 'bg-red-100 text-red-700' },
  cero: { titulo: 'Sin ganancia', color: 'bg-red-100 text-red-700' },
  atrasado: { titulo: 'Precio atrasado', color: 'bg-orange-100 text-orange-700' },
  bajo: { titulo: 'Margen bajo', color: 'bg-amber-100 text-amber-700' },
  sin_costo: { titulo: 'Sin costo cargado', color: 'bg-slate-100 text-slate-600' },
}

export default function RevisarMargenes() {
  const [productos, setProductos] = useState<ProductoMargen[] | null>(null)
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [minimo, setMinimo] = useState(String(MARGEN_MINIMO_INICIAL))
  const [motivo, setMotivo] = useState<MotivoMargen | null>(null)
  const [precios, setPrecios] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState<string | null>(null)

  useEffect(function () {
    async function cargar() {
      try {
        const res = await fetch('/api/productos/margenes', { cache: 'no-store' })
        const json = await res.json()
        if (json.ok) {
          setProductos(json.data)
          setError('')
        } else setError(json.error || 'No se pudo cargar el listado')
      } catch {
        setError('No hubo respuesta del servidor')
      }
    }
    cargar()
  }, [recarga])

  const lineas = useMemo(function () {
    return listarMargenes(productos ?? [], Number(minimo) || 0)
  }, [productos, minimo])

  const cuenta = useMemo(function () {
    const c: Partial<Record<MotivoMargen, number>> = {}
    for (const l of lineas) c[l.motivo] = (c[l.motivo] ?? 0) + 1
    return c
  }, [lineas])

  const filtro = motivo && cuenta[motivo] ? motivo : null
  const visibles = filtro ? lineas.filter(function (l) { return l.motivo === filtro }) : lineas

  function escribirPrecio(id: string, valor: string) {
    setPrecios(function (prev) { return { ...prev, [id]: valor } })
  }

  async function guardar(l: LineaMargen, precioVenta: number) {
    setGuardando(l._id)
    try {
      const res = await fetch('/api/productos/margenes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: l._id, precioVenta, costoVisto: l.precioCosto, precioVisto: l.precioVenta }),
      })
      const json = await res.json()
      if (json.ok) {
        toast.success(l.nombre + ': ' + formatPeso(precioVenta))
        setProductos(function (prev) {
          return (prev ?? []).map(function (p) { return p._id === l._id ? { ...p, ...json.data } : p })
        })
        escribirPrecio(l._id, '')
      } else {
        toast.error(json.error || 'Error al guardar')
        if (res.status === 409) setRecarga(function (r) { return r + 1 })
      }
    } catch {
      toast.error('No hubo respuesta del servidor. Actualizá la página y fijate si el precio quedó guardado.')
    }
    setGuardando(null)
  }

  function chip(valor: MotivoMargen | null, titulo: string, cantidad: number) {
    const activo = filtro === valor
    return (
      <button
        key={valor ?? 'todos'}
        type="button"
        aria-pressed={activo}
        onClick={function () { setMotivo(valor) }}
        className={
          'px-3 py-1.5 rounded-xl text-sm cursor-pointer transition-colors ' +
          (activo ? 'bg-orange-500 text-white font-semibold' : 'border border-slate-200 text-slate-600 hover:bg-slate-50')
        }
      >
        {titulo} ({cantidad})
      </button>
    )
  }

  function fila(l: LineaMargen) {
    const texto = precios[l._id] ?? ''
    const nuevo = Number(texto)
    const valido = texto !== '' && Number.isFinite(nuevo) && nuevo > 0
    const ocupado = guardando !== null
    const sinCosto = !(l.precioCosto > 0)
    const margenNuevo = valido && l.precioCosto > 0 ? Math.round(((nuevo - l.precioCosto) / l.precioCosto) * 100) : null
    return (
      <tr key={l._id} className="border-b border-slate-50 align-top break-inside-avoid">
        <td className="px-4 py-3 text-slate-400 text-xs">{l.codigo}</td>
        <td className="px-4 py-3">
          <span className="block font-medium text-slate-700">{l.nombre}</span>
          <span className={'inline-block mt-1 text-xs px-2 py-0.5 rounded-full font-semibold ' + MOTIVOS[l.motivo].color}>
            {MOTIVOS[l.motivo].titulo}
          </span>
        </td>
        <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">{l.cantidad} {l.unidad}</td>
        <td className="px-4 py-3 text-right text-slate-500 whitespace-nowrap">{formatPeso(l.precioCosto)}</td>
        <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">{formatPeso(l.precioVenta)}</td>
        <td className="px-4 py-3 text-right whitespace-nowrap">
          <span className="block font-semibold text-slate-700">
            {l.margenReal === null || l.motivo === 'sin_precio' ? '—' : Math.round(l.margenReal) + '%'}
          </span>
          {l.precioSugerido !== null && (
            <span className="block text-xs text-slate-400">antes {Math.round(l.margenGuardado)}%</span>
          )}
        </td>
        <td className="px-4 py-3 print:hidden">
          {sinCosto ? (
            <span className="text-xs text-slate-500">Cargale el costo desde Stock</span>
          ) : (
          <>
          <form
            className="flex items-center gap-2"
            onSubmit={function (e) {
              e.preventDefault()
              if (valido && !ocupado) guardar(l, nuevo)
            }}
          >
            <input
              type="number"
              step="any"
              min={0}
              value={texto}
              placeholder="Precio nuevo"
              aria-label={'Precio nuevo de ' + l.nombre}
              onChange={function (e) { escribirPrecio(l._id, e.target.value) }}
              className="w-32 border border-slate-200 rounded-xl px-2 py-1.5 text-right text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
            <button
              type="submit"
              disabled={!valido || ocupado}
              className="bg-orange-500 hover:bg-orange-600 text-white px-3 py-1.5 rounded-xl text-sm font-semibold cursor-pointer transition-colors disabled:opacity-40"
            >
              {guardando === l._id ? 'Guardando...' : 'Guardar'}
            </button>
          </form>
          <div className="flex flex-wrap gap-x-3 mt-1 text-xs">
            {margenNuevo !== null && (
              <span className={margenNuevo <= 0 ? 'text-red-600 font-semibold' : 'text-slate-500'}>Queda en {margenNuevo}%</span>
            )}
            {l.precioSugerido !== null && (
              <button
                type="button"
                onClick={function () { escribirPrecio(l._id, String(l.precioSugerido)) }}
                className="text-blue-500 hover:underline cursor-pointer"
              >
                Volver al {Math.round(l.margenGuardado)}%: {formatPeso(l.precioSugerido)}
              </button>
            )}
            {l.motivo === 'atrasado' && (
              <button
                type="button"
                disabled={ocupado}
                onClick={function () { guardar(l, l.precioVenta) }}
                className="text-slate-500 hover:underline cursor-pointer disabled:opacity-40"
              >
                Dejar el precio actual
              </button>
            )}
          </div>
          </>
          )}
        </td>
      </tr>
    )
  }

  return (
    <div className="p-6">
      <Toaster richColors position="top-right" />
      <Link href="/dashboard/stock" className="flex items-center gap-2 text-slate-500 hover:text-slate-700 text-sm mb-4 w-fit print:hidden">
        <ArrowLeft size={16} /> Volver a Stock
      </Link>
      <h1 className="text-2xl font-bold text-blue-500">Revisar márgenes</h1>
      <p className="text-slate-500 text-sm mt-1 mb-6">
        Productos con el precio atrasado, sin ganancia o con margen bajo. Ningún precio cambia hasta que tocás Guardar.
      </p>

      {error ? (
        <div className="bg-white rounded-3xl shadow-sm p-8 text-center text-sm text-red-600">
          {error}
          <button
            type="button"
            onClick={function () { setRecarga(function (r) { return r + 1 }) }}
            className="block mx-auto mt-3 text-blue-500 hover:underline cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      ) : productos === null ? (
        <div className="bg-white rounded-3xl shadow-sm p-8 text-center text-slate-400 text-sm">Cargando...</div>
      ) : (
        <div className="bg-white rounded-3xl shadow-sm">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3 print:hidden">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Margen bajo: menos de
              <input
                type="number"
                min={0}
                value={minimo}
                onChange={function (e) { setMinimo(e.target.value) }}
                className="w-20 border border-slate-200 rounded-xl px-2 py-1.5 text-right text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
              %
            </label>
            <div className="flex flex-wrap gap-2 flex-1">
              {chip(null, 'Todos', lineas.length)}
              {(Object.keys(MOTIVOS) as MotivoMargen[])
                .filter(function (m) { return cuenta[m] })
                .map(function (m) { return chip(m, MOTIVOS[m].titulo, cuenta[m] ?? 0) })}
            </div>
            <button
              type="button"
              onClick={function () { window.print() }}
              className="flex items-center gap-2 border border-slate-200 text-slate-600 hover:bg-slate-50 px-4 py-2 rounded-xl text-sm font-medium cursor-pointer transition-colors"
            >
              <Printer size={16} /> Imprimir
            </button>
          </div>

          {visibles.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm">No hay productos para revisar con ese margen</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-100">
                    <th className="px-4 py-3 font-semibold">Código</th>
                    <th className="px-4 py-3 font-semibold">Producto</th>
                    <th className="px-4 py-3 font-semibold text-right">Stock</th>
                    <th className="px-4 py-3 font-semibold text-right">Costo</th>
                    <th className="px-4 py-3 font-semibold text-right">Venta</th>
                    <th className="px-4 py-3 font-semibold text-right">Margen real</th>
                    <th className="px-4 py-3 font-semibold print:hidden">Precio nuevo</th>
                  </tr>
                </thead>
                <tbody>{visibles.map(fila)}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
