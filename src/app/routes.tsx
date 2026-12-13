import { lazy } from 'react'
import type { RouteObject } from 'react-router'
import { Layout } from './Layout'
import { NotFound } from './NotFound'
import { RouteError } from './RouteError'

const HomePage = lazy(() => import('../features/home/HomePage'))
const VenuesPage = lazy(() => import('../features/venues/VenuesPage'))
const VenuePage = lazy(() => import('../features/venues/VenuePage'))
const MapPage = lazy(() => import('../features/map/MapPage'))
const SeatsPage = lazy(() => import('../features/seats/SeatsPage'))
const EventsPage = lazy(() => import('../features/events/EventsPage'))
const FavoritesPage = lazy(() => import('../features/favorites/FavoritesPage'))
const RegisterPage = lazy(() => import('../features/register/RegisterPage'))
const PanoramaPage = lazy(() => import('../features/panorama/PanoramaPage'))
const AboutPage = lazy(() => import('../features/info/AboutPage'))
const HelpPage = lazy(() => import('../features/info/HelpPage'))
const PrivacyPage = lazy(() => import('../features/info/PrivacyPage'))
const TermsPage = lazy(() => import('../features/info/TermsPage'))

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'venues', element: <VenuesPage /> },
      { path: 'venues/:venueId', element: <VenuePage /> },
      { path: 'venues/:venueId/seats', element: <SeatsPage /> },
      { path: 'halls/:layoutId', element: <SeatsPage /> },
      { path: 'map', element: <MapPage /> },
      { path: 'events', element: <EventsPage /> },
      { path: 'favorites', element: <FavoritesPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'panorama', element: <PanoramaPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'help', element: <HelpPage /> },
      { path: 'privacy', element: <PrivacyPage /> },
      { path: 'terms', element: <TermsPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]
