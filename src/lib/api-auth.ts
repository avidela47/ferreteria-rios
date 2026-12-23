import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'

export async function checkAuth() {
  const session = await auth()
  if (!session?.user) {
    return {
      error: NextResponse.json(
        { ok: false, error: 'Tu sesión venció. Volvé a iniciar sesión.' },
        { status: 401 }
      ),
      session: null,
    }
  }
  return { error: null, session }
}