import { createRoute } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { AuthPage } from '../components/AuthPage'
export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/reset-password', component: () => <AuthPage mode="reset-password" /> })
