import { createRoute } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { AuthCallback } from '../components/AuthCallback'
export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/auth/callback', component: AuthCallback })
