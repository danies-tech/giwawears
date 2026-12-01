import type { ReactNode } from 'react'
import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { AuthProvider } from '../lib/customer-auth'
import '../styles/app.css'

export const Route = createRootRoute({
  head: () => ({ meta: [{ charSet: 'utf-8' }, { name: 'viewport', content: 'width=device-width, initial-scale=1' }, { title: 'GIWA WEARS — Wear Your Story' }] }),
  component: RootComponent,
})

function RootComponent() {
  return <html lang="en"><head><HeadContent /></head><body><AuthProvider><Outlet /></AuthProvider><Scripts /></body></html>
}
export function ErrorBoundary({ children }: { children: ReactNode }) { return <>{children}</> }
