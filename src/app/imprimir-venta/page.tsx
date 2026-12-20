'use client'

import { useState, useEffect } from 'react'
import { formatPeso, formatFechaHora } from '@/lib/utils'

interface Item {
  codigo?: string
  nombre: string
  cantidad: number
  precioVenta: number
  subtotal: number
}

interface Venta {
  numero: number
  cliente: string
  formaPago: string
  items: Item[]
  total: number
  nota: string
  createdAt: string
}

// Se imprime en hoja A4, pero con formato de ticket: una columna angosta
// centrada arriba de la hoja, con borde punteado para poder recortarla.
const ANCHO_MM = 95

export default function ImprimirVentaPage() {
  const [venta, setVenta] = useState<Venta | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchVenta = async () => {
      const params = new URLSearchParams(window.location.search)
      const id = params.get('id')
      if (!id) {
        setLoading(false)
        return
      }
      const res = await fetch('/api/ventas/' + id)
      const json = await res.json()
      if (json.ok) setVenta(json.data)
      setLoading(false)
    }
    fetchVenta()
  }, [])

  useEffect(() => {
    if (!venta) return
    document.title = 'Ferreteria Rios - Ticket ' + venta.numero
  }, [venta])

  if (loading) {
    return <div className="p-8 text-center text-slate-400">Cargando...</div>
  }

  if (!venta) {
    return <div className="p-8 text-center text-slate-400">Venta no encontrada</div>
  }

  const fecha = formatFechaHora(venta.createdAt)

  return (
    <div className="ticket-pagina">
      <div className="ticket-acciones">
        <button
          onClick={function () { window.print() }}
          className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          Imprimir / Guardar como PDF
        </button>
      </div>

      <div className="ticket">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt="Ferreteria Rios"
          className="ticket-logo"
        />

        <p className="ticket-numero">Ticket N° {venta.numero}</p>
        <p className="ticket-fecha">{fecha}</p>

        <div className="ticket-sep" />

        <p className="ticket-dato">Cliente: {venta.cliente || 'Consumidor Final'}</p>
        <p className="ticket-dato">Forma de pago: <span className="capitalize">{venta.formaPago}</span></p>

        <div className="ticket-sep" />

        {venta.items.map(function (item, i) {
          return (
            <div key={i} className={i > 0 ? 'ticket-item ticket-item-sig' : 'ticket-item'}>
              {item.codigo && <p className="ticket-codigo">{item.codigo}</p>}
              <p className="ticket-producto">{item.nombre}</p>
              <div className="ticket-fila ticket-fila-head">
                <span className="ticket-col-cant">Cant.</span>
                <span className="ticket-col-unit">P. Unit.</span>
                <span className="ticket-col-sub">Subtotal</span>
              </div>
              <div className="ticket-fila">
                <span className="ticket-col-cant">{item.cantidad}</span>
                <span className="ticket-col-unit">{formatPeso(item.precioVenta)}</span>
                <span className="ticket-col-sub">{formatPeso(item.subtotal)}</span>
              </div>
            </div>
          )
        })}

        <div className="ticket-sep" />

        <div className="ticket-total">
          <span>TOTAL</span>
          <span>{formatPeso(venta.total)}</span>
        </div>

        {venta.nota && (
          <>
            <div className="ticket-sep" />
            <p className="ticket-nota">Nota: {venta.nota}</p>
          </>
        )}

        <div className="ticket-sep" />

        <p className="ticket-gracias">Gracias por su compra</p>
      </div>

      <style jsx global>{`
        .ticket-pagina {
          min-height: 100vh;
          background: #f1f5f9;
          padding: 24px 0;
        }
        .ticket-acciones {
          display: flex;
          justify-content: center;
          margin-bottom: 16px;
        }
        .ticket {
          width: ${ANCHO_MM}mm;
          margin: 0 auto;
          background: #fff;
          color: #000;
          padding: 6mm 7mm 8mm;
          box-sizing: border-box;
          font-family: Arial, Helvetica, sans-serif;
          font-size: 13.5px;
          line-height: 1.35;
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15);
        }
        .ticket p {
          margin: 0;
        }
        .ticket-logo {
          display: block;
          width: 50%;
          height: auto;
          margin: 0 auto 10px;
          filter: grayscale(1) contrast(1.1);
        }
        .ticket-numero {
          text-align: center;
          font-size: 20px;
          font-weight: 700;
        }
        .ticket-fecha {
          text-align: center;
          margin-top: 4px;
        }
        .ticket-sep {
          border-top: 1px dashed #000;
          margin: 9px 0;
        }
        .ticket-dato + .ticket-dato {
          margin-top: 5px;
        }
        .ticket-codigo {
          font-size: 11.5px;
          margin-bottom: 4px;
        }
        .ticket-producto {
          font-size: 15px;
          font-weight: 700;
          line-height: 1.45;
          word-break: break-word;
        }
        .ticket-item-sig {
          margin-top: 9px;
          padding-top: 9px;
          border-top: 1px dotted #999;
        }
        .ticket-fila {
          display: flex;
          align-items: baseline;
          margin-top: 3px;
        }
        .ticket-fila-head {
          font-weight: 700;
          font-size: 12.5px;
          margin-top: 8px;
        }
        .ticket-col-cant {
          width: 15%;
        }
        .ticket-col-unit {
          flex: 1;
        }
        .ticket-col-sub {
          text-align: right;
        }
        .ticket-total {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          font-size: 26px;
          font-weight: 700;
        }
        .ticket-nota {
          font-size: 12.5px;
          word-break: break-word;
        }
        .ticket-gracias {
          text-align: center;
        }

        @media print {
          @page {
            size: A4;
            margin: 12mm;
          }
          html,
          body {
            margin: 0;
            padding: 0;
            background: #fff;
          }
          .ticket-acciones {
            display: none;
          }
          .ticket-pagina {
            min-height: 0;
            padding: 0;
            background: #fff;
          }
          .ticket {
            box-shadow: none;
            margin: 0 auto;
            border: 1px dashed #999;
          }
          .ticket-item,
          .ticket-total {
            break-inside: avoid;
          }
        }
      `}</style>
    </div>
  )
}
