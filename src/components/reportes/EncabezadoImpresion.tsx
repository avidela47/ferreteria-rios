'use client'

import Image from 'next/image'
import { formatFechaHora } from '@/lib/utils'

// Encabezado que solo aparece en la hoja impresa
export default function EncabezadoImpresion({ titulo, periodo }: { titulo: string; periodo: string }) {
  return (
    <div className="hidden print:flex items-center justify-between mb-4 pb-3 border-b-2 border-slate-800">
      <Image src="/logo.png" alt="Ferreteria Rios" width={110} height={55} />
      <div className="text-right text-sm text-slate-700">
        <p className="font-bold text-lg text-slate-900">{titulo}</p>
        <p className="font-medium">{periodo}</p>
        <p className="text-xs text-slate-500">Impreso: {formatFechaHora(new Date())}</p>
      </div>
      <style jsx global>{`
        @media print {
          @page { size: A4; margin: 12mm 10mm; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
    </div>
  )
}
