'use client'

import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { calcularMargen, calcularPrecioVenta, formatPeso } from '@/lib/utils'
import { LineaPrecio, RevisionPrecios } from '@/lib/precios-compra'

interface Props {
  id: string
  numero: number
  onCerrar: () => void
  onRecibida: () => void
}

type Modo = 'precio' | 'margen' | 'otro'

interface Eleccion {
  modo: Modo | null
  /** Texto de los campos a mano (precio y margen se completan entre sí) */
  precio: string
  margen: string
}

function precioElegido(l: LineaPrecio, e: Eleccion): number | null {
  if (e.modo === 'precio') return l.precioActual
  if (e.modo === 'margen') return l.precioSugerido
  if (e.modo === 'otro') {
    const n = Number(e.precio)
    return e.precio !== '' && Number.isFinite(n) && n > 0 ? n : null
  }
  return null
}

function textoMargen(costo: number, precio: number): string {
  return costo > 0 ? Math.round(calcularMargen(costo, precio)) + '%' : 'sin costo'
}

export default function RecibirCompra({ id, numero, onCerrar, onRecibida }: Props) {
  const [revision, setRevision] = useState<RevisionPrecios | null>(null)
  const [elecciones, setElecciones] = useState<Record<string, Eleccion>>({})
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let vigente = true
    const cargar = async () => {
      try {
        const res = await fetch('/api/compras/' + id + '/precios')
        const json = await res.json()
        if (!vigente) return
        if (!json.ok) {
          setError(json.error || 'No se pudieron cargar los precios')
          return
        }
        const data: RevisionPrecios = json.data
        const iniciales: Record<string, Eleccion> = {}
        for (const l of data.lineas) {
          iniciales[l.itemId] = { modo: l.nuevo ? 'otro' : null, precio: '', margen: '' }
        }
        setElecciones(iniciales)
        setRevision(data)
      } catch {
        if (vigente) setError('No se pudieron cargar los precios')
      }
    }
    cargar()
    return () => { vigente = false }
  }, [id, recarga])

  function cambiar(itemId: string, cambios: Partial<Eleccion>) {
    setElecciones(function (prev) {
      return { ...prev, [itemId]: { ...prev[itemId], ...cambios } }
    })
  }

  function cambiarPrecio(l: LineaPrecio, valor: string) {
    const n = Number(valor)
    cambiar(l.itemId, {
      precio: valor,
      margen: valor !== '' && n > 0 && l.costoNuevo > 0 ? String(calcularMargen(l.costoNuevo, n)) : '',
    })
  }

  function cambiarMargen(l: LineaPrecio, valor: string) {
    const n = Number(valor)
    cambiar(l.itemId, {
      margen: valor,
      precio: valor !== '' && Number.isFinite(n) && l.costoNuevo > 0
        ? String(calcularPrecioVenta(l.costoNuevo, n))
        : '',
    })
  }

  const lineas = revision ? revision.lineas : []
  const aumentos = lineas.filter(function (l) { return !l.nuevo })
  const nuevos = lineas.filter(function (l) { return l.nuevo })
  const faltan = lineas.filter(function (l) {
    return precioElegido(l, elecciones[l.itemId]) === null
  }).length

  function elegirParaTodos(modo: 'precio' | 'margen') {
    setElecciones(function (prev) {
      const copia = { ...prev }
      for (const l of aumentos) {
        if (modo === 'margen' && l.precioSugerido === null) continue
        copia[l.itemId] = { ...copia[l.itemId], modo }
      }
      return copia
    })
  }

  async function confirmar() {
    setGuardando(true)
    try {
      const res = await fetch('/api/compras/' + id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estado: 'recibida',
          precios: lineas.map(function (l) {
            return {
              itemId: l.itemId,
              precioVenta: precioElegido(l, elecciones[l.itemId]),
              costoAnterior: l.costoAnterior,
              precioActual: l.precioActual,
            }
          }),
        }),
      })
      const json = await res.json()
      if (json.ok) {
        toast.success(json.mensaje)
        onRecibida()
        return
      }
      toast.error(json.error || 'Error al recibir la orden')
      if (res.status === 409) {
        setRevision(null)
        setRecarga(function (r) { return r + 1 })
      }
    } catch {
      toast.error('No hubo respuesta del servidor. Actualizá la página y fijate si la orden quedó recibida antes de reintentar.')
    }
    setGuardando(false)
  }

  function camposAMano(l: LineaPrecio) {
    const e = elecciones[l.itemId]
    return (
      <div className="flex flex-wrap items-center gap-3 mt-2">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Margen %
          <input
            type="number"
            step="any"
            value={e.margen}
            disabled={!(l.costoNuevo > 0)}
            onChange={function (ev) { cambiarMargen(l, ev.target.value) }}
            className="w-24 border border-slate-200 rounded px-2 py-1 text-right text-sm focus:outline-none focus:ring-1 focus:ring-orange-400 disabled:bg-slate-100"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Precio de venta $
          <input
            type="number"
            step="any"
            min={0}
            value={e.precio}
            onChange={function (ev) { cambiarPrecio(l, ev.target.value) }}
            className="w-28 border border-slate-200 rounded px-2 py-1 text-right text-sm focus:outline-none focus:ring-1 focus:ring-orange-400"
          />
        </label>
      </div>
    )
  }

  function opcion(l: LineaPrecio, modo: Modo, titulo: string, precio: number | null) {
    const activa = elecciones[l.itemId].modo === modo
    const pierde = precio !== null && precio <= l.costoNuevo
    return (
      <button
        type="button"
        aria-pressed={activa}
        onClick={function () { cambiar(l.itemId, { modo }) }}
        className={
          'text-left border rounded-xl px-3 py-2 text-sm cursor-pointer transition-colors ' +
          (activa ? 'border-orange-500 bg-orange-50' : 'border-slate-200 hover:bg-slate-50')
        }
      >
        <span className="block font-medium text-slate-700">{titulo}</span>
        {precio !== null ? (
          <span className={'block text-xs ' + (pierde ? 'text-red-600 font-semibold' : 'text-slate-500')}>
            {formatPeso(precio)} · margen {textoMargen(l.costoNuevo, precio)}
          </span>
        ) : (
          <span className="block text-xs text-slate-500">Lo escribís vos</span>
        )}
      </button>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-recibir"
        className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col"
      >
        <div className="flex items-center justify-between p-5 border-b">
          <h2 id="titulo-recibir" className="font-bold text-blue-500">Recibir orden #{numero}</h2>
          <button
            onClick={onCerrar}
            disabled={guardando}
            aria-label="Cerrar"
            className="text-slate-400 hover:text-slate-600 cursor-pointer disabled:opacity-50"
          >
            X
          </button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto">
          {error ? (
            <p className="text-sm text-red-600">{error}</p>
          ) : !revision ? (
            <p className="text-sm text-slate-400 text-center py-6">Comparando costos...</p>
          ) : (
            <>
              {lineas.length === 0 && (
                <p className="text-sm text-slate-600">
                  Ningún producto aumentó y no hay productos nuevos. Al confirmar se suma el stock y los precios de venta quedan igual.
                </p>
              )}

              {aumentos.length > 0 && (
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="font-semibold text-slate-700">Aumentaron de costo ({aumentos.length})</h3>
                    {aumentos.length > 1 && (
                      <div className="flex gap-2">
                        <button
                          onClick={function () { elegirParaTodos('precio') }}
                          className="text-xs bg-slate-50 text-slate-600 hover:bg-slate-100 px-2 py-1 rounded cursor-pointer"
                        >
                          Mantener precio en todos
                        </button>
                        <button
                          onClick={function () { elegirParaTodos('margen') }}
                          className="text-xs bg-slate-50 text-slate-600 hover:bg-slate-100 px-2 py-1 rounded cursor-pointer"
                        >
                          Mantener margen en todos
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="space-y-3">
                    {aumentos.map(function (l) {
                      const costoAnterior = l.costoAnterior ?? 0
                      const precioActual = l.precioActual ?? 0
                      return (
                        <div key={l.itemId} className="border border-slate-200 rounded-2xl p-4">
                          <p className="font-medium text-slate-700">
                            {l.nombre}
                            {l.codigo && <span className="text-slate-400 text-xs ml-2">#{l.codigo}</span>}
                          </p>
                          <p className="text-sm text-slate-500 mt-1 mb-3">
                            Costo: {formatPeso(costoAnterior)} → <span className="font-semibold text-red-600">{formatPeso(l.costoNuevo)}</span>
                            {costoAnterior > 0 && ' (+' + (((l.costoNuevo - costoAnterior) / costoAnterior) * 100).toFixed(1).replace('.', ',') + '%)'}
                            {' · '}Margen de antes: {textoMargen(costoAnterior, precioActual)}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {precioActual > 0 && opcion(l, 'precio', 'Mantener el precio', precioActual)}
                            {l.precioSugerido !== null && opcion(l, 'margen', 'Mantener el margen', l.precioSugerido)}
                            {opcion(l, 'otro', 'Poner otro precio', null)}
                          </div>
                          {elecciones[l.itemId].modo === 'otro' && camposAMano(l)}
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}

              {nuevos.length > 0 && (
                <section>
                  <h3 className="font-semibold text-slate-700 mb-3">Productos nuevos, sin precio ({nuevos.length})</h3>
                  <div className="space-y-3">
                    {nuevos.map(function (l) {
                      return (
                        <div key={l.itemId} className="border border-slate-200 rounded-2xl p-4">
                          <p className="font-medium text-slate-700">
                            {l.nombre}
                            {l.codigo && <span className="text-slate-400 text-xs ml-2">#{l.codigo}</span>}
                          </p>
                          <p className="text-sm text-slate-500 mt-1">Costo: {formatPeso(l.costoNuevo)}</p>
                          {camposAMano(l)}
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}

              {revision.bajaron > 0 && (
                <p className="text-xs text-slate-500">
                  {revision.bajaron === 1 ? '1 producto bajó' : revision.bajaron + ' productos bajaron'} de costo: conserva{revision.bajaron === 1 ? '' : 'n'} el precio de venta y sube el margen.
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 p-5 border-t">
          {revision && faltan > 0 && (
            <p className="text-sm text-orange-600 mr-auto">
              {faltan === 1 ? 'Falta decidir 1 producto' : 'Falta decidir ' + faltan + ' productos'}
            </p>
          )}
          <button
            onClick={onCerrar}
            disabled={guardando}
            className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            onClick={confirmar}
            disabled={!revision || faltan > 0 || guardando}
            className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-xl text-sm font-medium cursor-pointer transition-colors disabled:opacity-50"
          >
            {guardando ? 'Recibiendo...' : 'Confirmar y sumar al stock'}
          </button>
        </div>
      </div>
    </div>
  )
}
