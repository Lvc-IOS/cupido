import { BrowserRouter, Route, Routes, NavLink, useNavigate } from 'react-router-dom'
import { useMemo } from 'react'
import { AuthProvider, useAuth } from './state/auth'
import { DataProvider, useData } from './state/data'
import { PartnerProvider, usePartner } from './state/partner'
import { PartnerSwitcher } from './components/PartnerSwitcher'
import { PartnerTabs } from './components/PartnerTabs'
import { RequirePartner } from './components/RequirePartner'
import { Button, Card, Spinner } from './ui'
import { BellIcon, HeartIcon, MapPinIcon, InboxIcon, GiftIcon, HomeIcon } from './icons'
import { buildReminders } from './lib/reminders'
import { todayISO } from './lib/dates'
import { isDemo } from './lib/supabase'
import { pendingCount } from './lib/inbox'
import LoginPage from './pages/Login'
import PartnerHome, { OverviewHome } from './pages/PartnerHome'
import WishlistPage from './pages/Wishlist'
import OutingsPage from './pages/Outings'
import PeoplePage from './pages/People'
import ProfilePage from './pages/Profile'
import RemindersPage from './pages/Reminders'
import ApologizePage from './pages/Apologize'
import ImportChatPage from './pages/ImportChat'
import Onboarding from './pages/Onboarding'
import InboxPage from './pages/Inbox'
import ConnectPage from './pages/Connect'
import ConnectPage from './pages/Connect'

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
  const { selection } = usePartner()
  const navigate = useNavigate()
  const today = todayISO()
  const reminders = useMemo(() => {
    const partnerIds = selection === 'all' ? 'all' : [selection]
    return buildReminders(data, partnerIds, today)
  }, [data, selection, today])

  return (
    <header className="flex items-center justify-between gap-3 px-4 py-3 pt-safe">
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
  const { selection, activePartners } = usePartner()
  const { data } = useData()
  const homePath = selection === 'all' ? '/' : `/p/${selection}`

  const activeIds = useMemo(() => new Set(activePartners.map((p) => p.id)), [activePartners])
  const pending = pendingCount(data.suggestions, activeIds)
  const pendingBadge = pending > 0 ? (pending > 9 ? '9+' : String(pending)) : undefined

  const tabs = [
    { to: homePath, label: 'Oggi', icon: HomeIcon },
    { to: '/novita', label: 'Novità', icon: InboxIcon, badge: pendingBadge },
    { to: '/regali', label: 'Regali', icon: GiftIcon },
    { to: '/uscite', label: 'Uscite', icon: MapPinIcon },
    { to: '/profilo', label: 'Lei', icon: HeartIcon },
  ]

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/80 pb-safe backdrop-blur">
      <div className="mx-auto flex max-w-lg items-stretch justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                `flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium ${
                  isActive ? 'text-accent' : 'text-muted'
                }`
              }
            >
              <span className="relative">
                <Icon className="h-6 w-6" />
                {tab.badge ? (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-ink">
                    {tab.badge}
                  </span>
                ) : null}
              </span>
              <span>{tab.label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}

function Shell() {
  const { status } = useAuth()
  const { loading, error, reload } = useData()
  const { activePartners } = usePartner()

  if (status === 'loading') return <LoadingScreen />
  if (status === 'signedOut') return <LoginPage />
  if (loading) return <LoadingScreen />
  if (error) return <ErrorScreen error={error} onRetry={() => void reload()} />

  if (activePartners.length === 0) {
    return <Onboarding />
  }

  return (
    <div className="pb-28">
      <div className="sticky top-0 z-20 border-b border-line bg-paper/80 backdrop-blur">
        <Header />
        {isDemo ? (
          <div className="bg-accent-soft px-4 py-1.5 text-center text-xs text-muted">
            Dati di esempio — modalità demo, nulla viene salvato
          </div>
        ) : null}
        <PartnerTabs />
      </div>
      <main className="mx-auto max-w-lg px-4 py-6">
        <Routes>
          <Route path="/" element={<OverviewHome />} />
          <Route path="/p/:id" element={<PartnerHome />} />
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
          <Route path="/importa" element={<ImportChatPage />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route
            path="/scusa"
            element={
              <RequirePartner>
                {(partner) => <ApologizePage partner={partner} />}
              </RequirePartner>
            }
          />
          <Route path="/novita" element={<InboxPage />} />
          <Route path="/collega" element={<ConnectPage />} />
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
