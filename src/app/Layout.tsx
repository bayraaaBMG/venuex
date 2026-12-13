import { Suspense } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router'
import { Icon, type IconName } from '../components/Icon'
import { PageSkeleton } from '../components/ui'
import { useTheme } from './theme'

const nav: { to: string; label: string; icon: IconName }[] = [
  { to: '/venues', label: 'Газрууд', icon: 'list' },
  { to: '/map', label: 'Зураг', icon: 'map' },
  { to: '/events', label: 'Үзвэр', icon: 'calendar' },
  { to: '/favorites', label: 'Хадгалсан', icon: 'heart' },
]

export function Layout() {
  const { theme, toggle } = useTheme()
  return (
    <>
      <a className="skip-link" href="#main">Үндсэн агуулга руу шилжих</a>
      <header className="site-header">
        <div className="wrap">
          <Link to="/" className="logo" aria-label="VenueX, нүүр хуудас">Venue<span>X</span></Link>
          <nav className="site-nav" aria-label="Үндсэн цэс">
            {nav.map(({ to, label, icon }) => (
              <NavLink key={to} to={to}><Icon name={icon} />{label}</NavLink>
            ))}
          </nav>
          <button type="button" className="icon-button" onClick={toggle} aria-label={theme === 'dark' ? 'Цайвар горимд шилжих' : 'Бараан горимд шилжих'}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <nav aria-label="Нэмэлт цэс">
            <Link to="/about">Мэдээллийн эх сурвалж</Link>
            <Link to="/register">Байгууллага бүртгүүлэх</Link>
            <Link to="/help">Тусламж</Link>
            <Link to="/privacy">Нууцлал</Link>
            <Link to="/terms">Үйлчилгээний нөхцөл</Link>
          </nav>
          <p>VenueX 0.3 нь туршилтын хувилбар бөгөөд тасалбар борлуулахгүй. Байршлын өгөгдөл <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>.</p>
        </div>
      </footer>
      <ScrollRestoration />
    </>
  )
}
