import { BrowserRouter, Route, Routes, Link, useNavigate } from 'react-router-dom'
import { useMemo } from 'react'
import { AuthProvider, useAuth } from './state/auth'
import { DataProvider, useData } from './state/data'
import { PartnerProvider, usePartner } from './state/partner'
import { PartnerSwitcher } from './components/PartnerSwitcher'
import { RequirePartner } from './components/RequirePartner'
import { Button, Card, Spinner } from './ui'
import { BellIcon, HeartIcon, MapPinIcon, UsersIcon, GiftIcon, HomeIcon } from './icons'
import { buildReminders } from './lib/reminders'
import { todayISO } from './lib/dates'
import LoginPage from './pages/Login'
import DashboardPage from './pages/Dashboard'
import WishlistPage from './pages/Wishlist'
import OutingsPage from './pages/Outings'
import PeoplePage from './pages/People'
import ProfilePage from './pages/Profile'
import RemindersPage from './pages/Reminders'
import ApologizePage from './pages/Apologize'

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner className="h-8 w-8" />
    </div>
  )
}

function ErrorScreen({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-md p-6">
      <Card className="text-center">
        <p className="font-display text-xl text-ink">Qualcosa è andato storto</p>
        <p className="mt-2 text-sm text-muted">{error}</p>
        <Button className="mt-4" onClick={onRetry}>
          Riprova
        </Button>
      </Card>
    </div>
  )
}

function Header() {
  const { data } = useData()
  const { selection, current, select } = usePartner()
  const navigate = useNavigate()
  const today = todayISO()
  const reminders = useMemo(() => {
    const partnerIds = selection === 'all' ? 'all' : [selection]
    return buildReminders(data, partnerIds, today)
  }, [data, selection, today])

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-paper/80 px-4 py-3 pt-safe backdrop-blur">
      <PartnerSwitcher />
      <button
        type="button"
        onClick={() => navigate('/promemoria')}
        className="relative flex h-11 w-11 items-center justify-center rounded-2xl text-ink hover:bg-line/40"
        aria-label="Promemoria"
      >
        <BellIcon className="h-5 w-5" />
        {reminders.length > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-medium text-accent-ink">
            {reminders.length}
          </span>
        ) : null}
      </button>
    </header>
  )
}

function BottomTabs() {
  const { selection } = usePartner()
  const tabs = [
    { to: '/', label: 'Oggi', icon: HomeIcon },
    { to: '/regali', label: 'Regali', icon: GiftIcon },
    { to: '/uscite', label: 'Uscite', icon: MapPinIcon },
    { to: '/persone', label: 'Persone', icon: UsersIcon },
    { to: '/profilo', label: 'Lei', icon: HeartIcon },
  ]

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/80 pb-safe backdrop-blur">
      <div className="mx-auto flex max-w-lg items-stretch justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive =
            tab.to === '/' ? window.location.pathname === '/' : window.location.pathname.startsWith(tab.to)
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium ${
                isActive ? 'text-accent' : 'text-muted'
              }`}
            >
              <Icon className="h-6 w-6" />
              <span>{tab.label}</span>
              {tab.to === '/profilo' && selection !== 'all' ? (
                <span className="h-1 w-1 rounded-full bg-accent" />
              ) : null}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

function OnboardingCard() {
  const { create } = usePartner()
  const [name, setName] = useState('')
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (name.trim()) {
      void create(name.trim())
    }
  }
  return (
    <div className="mx-auto max-w-md p-6">
      <Card className="text-center">
        <h1 className="font-display text-3xl text-ink">Chi è lei?</h1>
        <p className="mt-2 text-sm text-muted">Aggiungi la prima persona a cui vuoi dedicare Cupido.</p>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome"
            className="w-full h-11 rounded-xl border border-line bg-card px-3 text-base"
            autoFocus
          />
          <Button type="submit" className="w-full">
            Aggiungi
          </Button>
        </form>
      </Card>
    </div>
  )
}

function Shell() {
  const { status } = useAuth()
  const { data, loading, error, reload } = useData()
  const { activePartners } = usePartner()

  if (status === 'loading') return <LoadingScreen />
  if (status === 'signedOut') return <LoginPage />
  if (loading) return <LoadingScreen />
  if (error) return <ErrorScreen error={error} onRetry={() => void reload()} />

  if (activePartners.length === 0) {
    return <OnboardingCard />
  }

  return (
    <div className="pb-28">
      <Header />
      <main className="mx-auto max-w-lg px-4 py-6">
        <Routes>
          <Route
            path="/"
            element={
              <RequirePartner>
                {(partner) => <DashboardPage partner={partner} />}
              </RequirePartner>
            }
          />
          <Route
            path="/regali"
            element={
              <RequirePartner>
                {(partner) => <WishlistPage partner={partner} />}
              </RequirePartner>
            }
          />
          <Route
            path="/uscite"
            element={
              <RequirePartner>
                {(partner) => <OutingsPage partner={partner} />}
              </RequirePartner>
            }
          />
          <Route
            path="/persone"
            element={
              <RequirePartner>
                {(partner) => <PeoplePage partner={partner} />}
              </RequirePartner>
            }
          />
          <Route
            path="/profilo"
            element={
              <RequirePartner>
                {(partner) => <ProfilePage partner={partner} />}
              </RequirePartner>
            }
          />
          <Route path="/promemoria" element={<RemindersPage />} />
          <Route path="/scusa" element={<ApologizePage />} />
        </Routes>
      </main>
      <BottomTabs />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DataProvider>
          <PartnerProvider>
            <Shell />
          </PartnerProvider>
        </DataProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
