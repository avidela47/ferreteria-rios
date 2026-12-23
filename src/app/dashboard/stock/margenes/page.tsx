import { redirect } from 'next/navigation'
import { esAdmin } from '@/lib/permisos'
import RevisarMargenes from '@/components/stock/RevisarMargenes'

export default async function MargenesPage() {
  if (!(await esAdmin())) redirect('/dashboard/stock')
  return <RevisarMargenes />
}
