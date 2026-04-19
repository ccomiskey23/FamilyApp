import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PUBLIC_PATHS = ['/login', '/signup', '/forgot-password', '/join']
const ONBOARDING_PATHS = ['/create-family', '/join-family', '/connect-calendar']

export async function proxy(request: NextRequest) {
  // Gracefully skip auth logic if Supabase isn't configured yet
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  const path = request.nextUrl.pathname

  // Allow API routes and static assets
  if (path.startsWith('/api') || path.startsWith('/_next') || path.startsWith('/favicon')) {
    return supabaseResponse
  }

  // Not logged in → only allow public paths
  if (!user) {
    if (PUBLIC_PATHS.some(p => path.startsWith(p)) || path === '/') {
      return supabaseResponse
    }
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Logged in, on auth pages → redirect to home
  if (PUBLIC_PATHS.some(p => path.startsWith(p))) {
    const url = request.nextUrl.clone()
    url.pathname = '/home'
    return NextResponse.redirect(url)
  }

  // Check if user has a family
  const { data: profile } = await supabase
    .from('profiles')
    .select('family_id')
    .eq('id', user.id)
    .single()

  const hasFamiliy = !!profile?.family_id

  // No family → route to onboarding (unless already there)
  if (!hasFamiliy) {
    if (ONBOARDING_PATHS.some(p => path.startsWith(p))) {
      return supabaseResponse
    }
    const url = request.nextUrl.clone()
    url.pathname = '/create-family'
    return NextResponse.redirect(url)
  }

  // Has family, on onboarding (not calendar connect) → go home
  if (hasFamiliy && (path.startsWith('/create-family') || path.startsWith('/join-family'))) {
    const url = request.nextUrl.clone()
    url.pathname = '/home'
    return NextResponse.redirect(url)
  }

  // Root → go to home
  if (path === '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/home'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
