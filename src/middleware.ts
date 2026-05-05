import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => request.cookies.getAll(), setAll: (c) => c.forEach(({ name, value, options }) => { request.cookies.set(name, value); response.cookies.set(name, value, options) }) } }
  )
  const { data: { user } } = await supabase.auth.getUser()
  const path = request.nextUrl.pathname
  const isAuth = path.startsWith('/login') || path.startsWith('/auth')
  if (!user && !isAuth) return NextResponse.redirect(new URL('/login', request.url))
  if (user && path === '/') return NextResponse.redirect(new URL('/dashboard', request.url))
  return response
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'] }
