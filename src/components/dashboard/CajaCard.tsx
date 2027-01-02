'use client'

import { useState, useEffect } from 'react'
import { formatPeso } from '@/lib/utils'
import { toast } from 'sonner'
import { Wallet, Lock, Unlock } from 'lucide-react'

// Antes de las 16:30 (hora Argentina) sale la siesta; desde las 16:30 sale la noche
const HORA_CORTE_SIESTA = 16.5

function horaArgentina(fecha: Date): number {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(fecha)
  let h = 0
  let m = 0
  for (const p of partes) {
    if (p.type === 'hour') h = Number(p.value)
    if (p.type === 'minute') m = Number(p.value)
  }
  return h + m / 60
}

function reproducir(v: HTMLVideoElement | null) {
  if (!v) return
  v.play().catch(function () {
    // si el navegador bloquea el sonido, se reproduce sin audio
    v.muted = true
    v.play().catch(function () {})
  })
}

interface CajaData {
  _id: string
  fecha: string
  deOtroDia?: boolean
  montoInicial: number
  usuarioApertura: string
  horaApertura: string
  estado: string
  efectivoEsperado: number
  efectivoVentas: number
  egresos?: { monto: number; motivo: string; usuario: string; hora: string }[]
  egresosTotal?: number
  otrosVentas: number
  otrosDetalle: Record<string, number>
}

interface FiadoCliente {
  cliente: string
  total: number
  cantidad: number
}

// Junta los fiados pendientes por cliente (sin distinguir mayúsculas ni espacios de más)
function agruparFiados(fiados: { cliente: string; total: number; estado: string }[]): FiadoCliente[] {
  const mapa = new Map<string, FiadoCliente>()
  for (const f of fiados) {
    if (f.estado !== 'pendiente') continue
    const nombre = (f.cliente || '').trim().replace(/\s+/g, ' ')
    const clave = nombre.toLowerCase()
    const actual = mapa.get(clave)
    if (actual) {
      actual.total += f.total || 0
      actual.cantidad += 1
    } else {
      mapa.set(clave, { cliente: nombre, total: f.total || 0, cantidad: 1 })
    }
  }
  return Array.from(mapa.values()).sort(function (a, b) { return b.total - a.total })
}

export default function CajaCard() {
  const [caja, setCaja] = useState<CajaData | null>(null)
  const [loading, setLoading] = useState(true)
  const [montoInicial, setMontoInicial] = useState('')
  const [montoSugerido, setMontoSugerido] = useState<number | null>(null)
  const [abriendo, setAbriendo] = useState(false)
  const [cerrando, setCerrando] = useState(false)
  const [mostrarCierre, setMostrarCierre] = useState(false)
  const [contado, setContado] = useState('')
  const [retiro, setRetiro] = useState('')
  const [nota, setNota] = useState('')
  const [mostrarEgreso, setMostrarEgreso] = useState(false)
  const [egresoMonto, setEgresoMonto] = useState('')
  const [egresoMotivo, setEgresoMotivo] = useState('')
  const [guardandoEgreso, setGuardandoEgreso] = useState(false)
  const [despedida, setDespedida] = useState<'apertura' | 'siesta' | 'noche' | null>(null)
  const [fiados, setFiados] = useState<FiadoCliente[]>([])

  useEffect(() => {
    fetchCaja()
    fetchFiados()
  }, [])

  async function fetchFiados() {
    try {
      const res = await fetch('/api/fiados')
      const json = await res.json()
      if (json.ok && Array.isArray(json.data)) setFiados(agruparFiados(json.data))
    } catch {
      // si falla, la tarjeta sigue funcionando sin la lista de fiados
    }
  }

  async function fetchCaja() {
    setLoading(true)
    const res = await fetch('/api/caja')
    const json = await res.json()
    if (json.ok) {
      setCaja(json.data)
      if (!json.data && json.montoSugerido !== null && json.montoSugerido !== undefined) {
        setMontoSugerido(json.montoSugerido)
        setMontoInicial(String(json.montoSugerido))
      } else {
        setMontoSugerido(null)
      }
    }
    setLoading(false)
  }

  async function abrirCaja() {
    if (!montoInicial || Number(montoInicial) < 0) {
      toast.error('Ingresá un monto inicial válido')
      return
    }
    setAbriendo(true)
    const res = await fetch('/api/caja', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ montoInicial: Number(montoInicial) }),
    })
    const json = await res.json()
    if (json.ok) {
      toast.success('Caja abierta correctamente')
      setDespedida('apertura')
      setMontoInicial('')
      fetchCaja()
    } else {
      toast.error(json.error || 'Error al abrir la caja')
    }
    setAbriendo(false)
  }

  function abrirCierre() {
    if (!caja) return
    setContado(String(Math.round(caja.efectivoEsperado * 100) / 100))
    setRetiro('')
    setNota('')
    setMostrarCierre(true)
  }

  async function registrarEgreso() {
    if (!caja) return
    const monto = Number(egresoMonto)
    if (!Number.isFinite(monto) || monto <= 0) {
      toast.error('Ingresá un monto válido')
      return
    }
    if (!egresoMotivo.trim()) {
      toast.error('Escribí el motivo')
      return
    }
    setGuardandoEgreso(true)
    const res = await fetch('/api/caja/' + caja._id + '/egresos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ monto, motivo: egresoMotivo }),
    })
    const json = await res.json()
    if (json.ok) {
      toast.success('Salida de caja registrada')
      setEgresoMonto('')
      setEgresoMotivo('')
      setMostrarEgreso(false)
      fetchCaja()
    } else {
      toast.error(json.error || 'Error al registrar la salida')
    }
    setGuardandoEgreso(false)
  }

  async function cerrarCaja() {
    if (!caja) return
    setCerrando(true)
    const res = await fetch('/api/caja/' + caja._id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        efectivoContado: Number(contado),
        retiro: Number(retiro === '' ? 0 : retiro),
        nota: nota,
      }),
    })
    const json = await res.json()
    if (json.ok) {
      toast.success('Caja cerrada correctamente')
      setMostrarCierre(false)
      const cierre = json.data && json.data.horaCierre ? new Date(json.data.horaCierre) : new Date()
      setDespedida(horaArgentina(cierre) < HORA_CORTE_SIESTA ? 'siesta' : 'noche')
      fetchCaja()
    } else {
      toast.error(json.error || 'Error al cerrar la caja')
    }
    setCerrando(false)
  }

  const fiadosTotal = fiados.reduce(function (acc, f) { return acc + f.total }, 0)
  const bloqueFiados = fiados.length > 0 ? (
    <div className="mb-4 bg-amber-50 rounded-2xl p-3">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-semibold text-amber-700">Fiados pendientes</p>
        <p className="text-sm font-bold text-amber-700">{formatPeso(fiadosTotal)}</p>
      </div>
      <ul className="space-y-0.5">
        {fiados.map(function (f) {
          return (
            <li key={f.cliente.toLowerCase()} className="flex justify-between text-xs text-slate-600">
              <span>
                {f.cliente}
                {f.cantidad > 1 && <span className="text-slate-400"> ({f.cantidad} fiados)</span>}
              </span>
              <span className="font-semibold">{formatPeso(f.total)}</span>
            </li>
          )
        })}
      </ul>
    </div>
  ) : null

  const banner = despedida ? (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={function () { setDespedida(null) }}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-4 text-center"
        onClick={function (e) { e.stopPropagation() }}
      >
        <video
          key={despedida}
          ref={reproducir}
          src={
            despedida === 'apertura'
              ? '/tito-bulon-buena-jornada.mp4'
              : despedida === 'siesta'
                ? '/tito-bulon-siesta-1630.mp4'
                : '/tito-bulon-que-descanses.mp4'
          }
          autoPlay
          playsInline
          onEnded={function () { setDespedida(null) }}
          className="w-full max-h-[70vh] rounded-2xl bg-black"
        />
        <button
          onClick={function () { setDespedida(null) }}
          className="mt-3 bg-orange-500 hover:bg-orange-600 text-white px-6 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors"
        >
          Listo
        </button>
      </div>
    </div>
  ) : null

  if (loading) {
    return (
      <>
        <div className="bg-white rounded-3xl shadow-sm p-5">
          <p className="text-sm text-slate-400">Cargando caja...</p>
        </div>
        {banner}
      </>
    )
  }

  if (!caja) {
    return (
      <>
        <div className="bg-white rounded-3xl shadow-sm hover:shadow-md transition-shadow duration-200 p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="bg-slate-100 text-slate-500 p-1.5 rounded-xl">
              <Unlock size={16} />
            </div>
            <h2 className="font-bold text-blue-500">Caja cerrada</h2>
          </div>
          <p className="text-xs text-slate-500 mb-3">
            {montoSugerido !== null
              ? 'Sugerido: ' + formatPeso(montoSugerido) + ' (lo que quedó al cerrar la última caja). Podés editarlo.'
              : 'Ingresá el efectivo inicial para abrir la caja de hoy'}
          </p>
          {bloqueFiados}
          <div className="flex gap-2">
            <input
              type="number"
              value={montoInicial}
              onChange={function (e) { setMontoInicial(e.target.value) }}
              placeholder="Ej: 20000"
              className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
            <button
              onClick={abrirCaja}
              disabled={abriendo}
              className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors disabled:opacity-50"
            >
              {abriendo ? 'Abriendo...' : 'Abrir caja'}
            </button>
          </div>
        </div>
        {banner}
      </>
    )
  }

  const contadoNum = Number(contado)
  const retiroNum = Number(retiro === '' ? 0 : retiro)
  const retiroMayor = contado !== '' && retiroNum > contadoNum
  const valido =
    contado !== '' &&
    Number.isFinite(contadoNum) &&
    contadoNum >= 0 &&
    Number.isFinite(retiroNum) &&
    retiroNum >= 0 &&
    retiroNum <= contadoNum
  const dif = valido ? Math.round((contadoNum - caja.efectivoEsperado) * 100) / 100 : 0
  const queda = valido ? Math.round((contadoNum - retiroNum) * 100) / 100 : 0

  return (
    <>
      <div className="bg-white rounded-3xl shadow-sm hover:shadow-md transition-shadow duration-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="bg-emerald-50 text-emerald-600 p-1.5 rounded-xl">
              <Wallet size={16} />
            </div>
            <h2 className="font-bold text-blue-500">Caja</h2>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">Abierta</span>
          </div>
          <span className="text-xs text-slate-500">Abrió: {caja.usuarioApertura}</span>
        </div>

        {caja.deOtroDia && (
          <p className="mb-3 text-xs font-semibold text-red-600 bg-red-50 rounded-xl px-3 py-2">
            Esta caja quedó abierta desde el {caja.fecha}. Cerrala con el efectivo real antes de abrir la de hoy.
          </p>
        )}

        <p className="text-xs text-slate-500">Efectivo que tiene que haber en la caja</p>
        <p className="text-3xl font-bold text-blue-500 tracking-tight mb-4">{formatPeso(caja.efectivoEsperado)}</p>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <p className="text-xs text-slate-500">Caja inicial</p>
            <p className="text-base font-bold text-blue-500">{formatPeso(caja.montoInicial)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Ventas efectivo hoy</p>
            <p className="text-base font-bold text-blue-500">{formatPeso(caja.efectivoVentas)}</p>
          </div>
          {(caja.egresosTotal ?? 0) > 0 && (
            <div className="col-span-2">
              <p className="text-xs text-slate-500">Salidas de caja</p>
              <p className="text-base font-bold text-red-500">− {formatPeso(caja.egresosTotal ?? 0)}</p>
              <ul className="mt-1 space-y-0.5">
                {(caja.egresos ?? []).map(function (e, i) {
                  return (
                    <li key={i} className="text-xs text-slate-500">
                      {formatPeso(e.monto)} · {e.motivo}{e.usuario ? ' (' + e.usuario + ')' : ''}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
          <div className="col-span-2">
            <p className="text-xs text-slate-500">Otros medios (tarjeta/transf./posnet)</p>
            <p className="text-base font-bold text-blue-500">{formatPeso(caja.otrosVentas)}</p>
          </div>
        </div>

        {bloqueFiados}

        {!mostrarCierre && (
          mostrarEgreso ? (
            <div className="mb-3 space-y-2 bg-slate-50 rounded-2xl p-3">
              <p className="text-xs text-slate-500">
                Plata que sacás de la caja (no se cuenta como gasto del negocio).
              </p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={egresoMonto}
                  placeholder="Monto"
                  onChange={function (e) { setEgresoMonto(e.target.value) }}
                  className="col-span-1 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
                <input
                  type="text"
                  value={egresoMotivo}
                  placeholder="Motivo (ej: flete)"
                  onChange={function (e) { setEgresoMotivo(e.target.value) }}
                  className="col-span-2 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={function () { setMostrarEgreso(false) }}
                  className="flex-1 border border-slate-200 text-blue-500 py-2 rounded-xl text-sm cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={registrarEgreso}
                  disabled={guardandoEgreso}
                  className="flex-1 bg-orange-500 hover:bg-orange-600 text-white py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors disabled:opacity-50"
                >
                  {guardandoEgreso ? 'Guardando...' : 'Registrar salida'}
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={function () { setMostrarEgreso(true) }}
              className="mb-2 w-full border border-slate-200 text-slate-500 hover:bg-slate-50 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors"
            >
              Sacar plata de la caja
            </button>
          )
        )}

        {!mostrarCierre ? (
          <button
            onClick={abrirCierre}
            className="w-full flex items-center justify-center gap-2 border border-slate-200 text-blue-500 hover:bg-slate-50 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors"
          >
            <Lock size={15} /> Cerrar caja
          </button>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 mb-1">
                  Contado en caja
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={contado}
                  onChange={function (e) { setContado(e.target.value) }}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 mb-1">
                  Retiro
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={retiro}
                  placeholder="0"
                  onChange={function (e) { setRetiro(e.target.value) }}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
            </div>

            {retiroMayor && (
              <p className="text-xs text-red-500 font-medium">El retiro no puede ser mayor a lo contado</p>
            )}

            <div className="bg-slate-50 rounded-2xl p-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Esperado</span>
                <span className="font-semibold text-blue-500">{formatPeso(caja.efectivoEsperado)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Diferencia</span>
                {!valido ? (
                  <span className="text-slate-300">—</span>
                ) : dif === 0 ? (
                  <span className="font-semibold text-emerald-600">Sin diferencia</span>
                ) : dif < 0 ? (
                  <span className="font-semibold text-red-500">Faltante {formatPeso(-dif)}</span>
                ) : (
                  <span className="font-semibold text-orange-600">Sobrante {formatPeso(dif)}</span>
                )}
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Queda para mañana</span>
                <span className="font-bold text-emerald-600">{valido ? formatPeso(queda) : '—'}</span>
              </div>
            </div>

            <input
              type="text"
              value={nota}
              onChange={function (e) { setNota(e.target.value) }}
              placeholder="Nota (opcional), por ejemplo el motivo de una diferencia"
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            />

            <div className="flex gap-2">
              <button
                onClick={function () { setMostrarCierre(false) }}
                className="flex-1 border border-slate-200 text-blue-500 py-2 rounded-xl text-sm cursor-pointer transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={cerrarCaja}
                disabled={cerrando || !valido}
                className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors disabled:opacity-50"
              >
                {cerrando ? 'Cerrando...' : 'Confirmar cierre'}
              </button>
            </div>
          </div>
        )}
      </div>
      {banner}
    </>
  )
}