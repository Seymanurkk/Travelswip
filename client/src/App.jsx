import { useState } from 'react'
import SplashScreen from './pages/SplashScreen'
import OnboardingCarousel from './pages/OnboardingCarousel'
import WelcomeScreen from './pages/WelcomeScreen'
import CitySelector from './pages/CitySelector'
import SwipeView from './pages/SwipeView'
import RouteView from './pages/RouteView'
import DiscoverPage from './pages/DiscoverPage'
import CityDetailPage from './pages/CityDetailPage'
import ProfilePage from './pages/ProfilePage'
import IntentScreen from './pages/IntentScreen'
import DateRangeScreen from './pages/DateRangeScreen'
import SearchPage from './pages/SearchPage'
import EventsPage from './pages/EventsPage'
import SavedRoutesPage from './pages/SavedRoutesPage'
import FavoritesPage from './pages/FavoritesPage'
import AdminPanelPage from './pages/AdminPanelPage'
import BottomNav from './components/BottomNav'

const SCREENS = {
  SPLASH: 'splash',
  ONBOARDING: 'onboarding',
  INTENT: 'intent',
  WELCOME: 'welcome',
  DISCOVER: 'discover',
  SEARCH: 'search',
  ROUTES: 'routes',
  EVENTS: 'events',
  FAVORITES: 'favorites',
  PROFILE: 'profile',
  ADMIN: 'admin',
  CITY: 'city',
  CITY_DETAIL: 'cityDetail',
  DATES: 'dates',
  SWIPE: 'swipe',
  ROUTE: 'route',
}

const ONBOARDING_DONE_KEY = 'tswipe.onboarded'

function isOnboarded() {
  try { return localStorage.getItem(ONBOARDING_DONE_KEY) === '1' } catch { return false }
}

export default function App() {
  const [screen, setScreen] = useState(isOnboarded() ? SCREENS.DISCOVER : SCREENS.SPLASH)
  const [navTab, setNavTab] = useState('discover')
  const [selectedCity, setSelectedCity] = useState(null)
  const [likedPlaces, setLikedPlaces] = useState([])
  const [activeSavedRoute, setActiveSavedRoute] = useState(null)
  const [searchInit, setSearchInit] = useState({ query: '', category: 'all', cityId: 'all' })
  const [userInterests, setUserInterests] = useState(() => {
    try {
      const p = JSON.parse(localStorage.getItem('tswipe.profile') || '{}')
      return Array.isArray(p.hobbies) ? p.hobbies : []
    } catch { return [] }
  })
  const [mode, setMode] = useState('tour')
  const [tripDates, setTripDates] = useState(null)
  const [filters, setFilters] = useState({
    category: 'all',
    maxPrice: 2,
    maxHours: 8,
    startTime: '09:00',
  })

  const markOnboarded = () => {
    try { localStorage.setItem(ONBOARDING_DONE_KEY, '1') } catch {}
  }

  const handleSplashStart = (city) => {
    if (city) setSelectedCity(city)
    setScreen(SCREENS.INTENT)
  }

  const handleSplashSignIn = () => {
    markOnboarded()
    setScreen(SCREENS.DISCOVER)
    setNavTab('discover')
  }

  const handleIntentSelect = (chosenMode) => {
    setMode(chosenMode)
    markOnboarded()
    if (selectedCity) {
      setLikedPlaces([])
      setActiveSavedRoute(null)
      setScreen(SCREENS.DATES)
    } else {
      setScreen(SCREENS.DISCOVER)
      setNavTab('discover')
    }
  }

  const handleDatesSelect = (range) => {
    setTripDates(range)
    setLikedPlaces([])
    setActiveSavedRoute(null)
    setScreen(SCREENS.SWIPE)
  }

  const handleOnboardingComplete = () => setScreen(SCREENS.WELCOME)
  const handleOnboardingSkip = () => {
    markOnboarded()
    setScreen(SCREENS.DISCOVER)
    setNavTab('discover')
  }

  const handleWelcomeComplete = (interests) => {
    setUserInterests(interests)
    try {
      const cur = JSON.parse(localStorage.getItem('tswipe.profile') || '{}')
      localStorage.setItem('tswipe.profile', JSON.stringify({ ...cur, hobbies: interests }))
    } catch {}
    markOnboarded()
    setScreen(SCREENS.DISCOVER)
    setNavTab('discover')
  }

  const handleCitySelect = (city) => {
    setSelectedCity(city)
    setLikedPlaces([])
    setActiveSavedRoute(null)
    setScreen(SCREENS.CITY_DETAIL)
  }

  const handleCreateRoute = () => {
    if (!selectedCity) return
    setLikedPlaces([])
    setActiveSavedRoute(null)
    setScreen(SCREENS.DATES)
  }

  const handleSwipeComplete = (liked) => {
    setLikedPlaces(liked)
    setActiveSavedRoute(null)
    setScreen(SCREENS.ROUTE)
  }

  // Hazır rota / Favori / Havuz üzerinden tek tıkla rota aç
  const handleQuickRoute = (cityObj, placesList) => {
    setSelectedCity(cityObj)
    setLikedPlaces(placesList)
    setActiveSavedRoute(null)
    setTripDates(null)
    setMode('tour')
    setScreen(SCREENS.ROUTE)
  }

  // Kaydedilmiş rotayı Rotalarım'dan geri aç
  const handleOpenSavedRoute = (savedRoute) => {
    setSelectedCity({ id: savedRoute.cityId, name: savedRoute.cityName, image: savedRoute.cityImage })
    setLikedPlaces(savedRoute.likedPlaces || [])
    setTripDates(savedRoute.tripDates || null)
    setActiveSavedRoute(savedRoute)
    setMode('tour')
    setScreen(SCREENS.ROUTE)
  }

  const handleOpenSearch = ({ query = '', category = 'all', cityId = 'all' } = {}) => {
    setSearchInit({ query, category, cityId })
    setNavTab('discover')
    setScreen(SCREENS.SEARCH)
  }

  const handleBack = () => {
    if (screen === SCREENS.ROUTE) {
      if (activeSavedRoute) {
        setActiveSavedRoute(null)
        setNavTab('routes')
        setScreen(SCREENS.ROUTES)
      } else {
        setScreen(SCREENS.SWIPE)
      }
    } else if (screen === SCREENS.SWIPE) setScreen(SCREENS.DATES)
    else if (screen === SCREENS.DATES) setScreen(SCREENS.CITY_DETAIL)
    else if (screen === SCREENS.CITY_DETAIL || screen === SCREENS.CITY || screen === SCREENS.SEARCH || screen === SCREENS.ADMIN) {
      setScreen(SCREENS.DISCOVER)
      setNavTab('discover')
    }
  }

  const handleRestart = () => {
    setSelectedCity(null)
    setLikedPlaces([])
    setActiveSavedRoute(null)
    setScreen(SCREENS.DISCOVER)
    setNavTab('discover')
  }

  const handleLogout = () => {
    try { localStorage.removeItem(ONBOARDING_DONE_KEY) } catch {}
    setUserInterests([])
    setSelectedCity(null)
    setLikedPlaces([])
    setActiveSavedRoute(null)
    setScreen(SCREENS.SPLASH)
  }

  // BottomNav + Sidebar ortak navigasyon
  const handleNav = (key) => {
    if (key === 'fab') {
      setSelectedCity(null)
      setLikedPlaces([])
      setActiveSavedRoute(null)
      setScreen(SCREENS.CITY)
      return
    }
    setNavTab(key)
    if (key === 'discover') setScreen(SCREENS.DISCOVER)
    else if (key === 'search') setScreen(SCREENS.SEARCH)
    else if (key === 'routes') setScreen(SCREENS.ROUTES)
    else if (key === 'events') setScreen(SCREENS.EVENTS)
    else if (key === 'favorites') setScreen(SCREENS.FAVORITES)
    else if (key === 'profile') setScreen(SCREENS.PROFILE)
    else if (key === 'admin') setScreen(SCREENS.ADMIN)
  }

  const showBottomNav = [
    SCREENS.DISCOVER,
    SCREENS.SEARCH,
    SCREENS.ROUTES,
    SCREENS.EVENTS,
    SCREENS.FAVORITES,
    SCREENS.CITY,
    SCREENS.PROFILE,
    SCREENS.ADMIN,
  ].includes(screen)

  return (
    <div className="h-full bg-dark flex flex-col">
      <div className="flex-1 min-h-0">
        {screen === SCREENS.SPLASH && (
          <SplashScreen onStart={handleSplashStart} onSignIn={handleSplashSignIn} />
        )}
        {screen === SCREENS.ONBOARDING && (
          <OnboardingCarousel onComplete={handleOnboardingComplete} onSkip={handleOnboardingSkip} />
        )}
        {screen === SCREENS.INTENT && (
          <IntentScreen
            city={selectedCity}
            onSelect={handleIntentSelect}
            onBack={() => setScreen(SCREENS.SPLASH)}
          />
        )}
        {screen === SCREENS.WELCOME && (
          <WelcomeScreen onComplete={handleWelcomeComplete} />
        )}
        {screen === SCREENS.DISCOVER && (
          <DiscoverPage
            onCitySelect={handleCitySelect}
            onNavigate={handleNav}
            onOpenSearch={handleOpenSearch}
            onQuickRoute={handleQuickRoute}
            userInterests={userInterests}
          />
        )}
        {screen === SCREENS.SEARCH && (
          <SearchPage
            initialQuery={searchInit.query}
            initialCategory={searchInit.category}
            initialCityId={searchInit.cityId}
            onCitySelect={handleCitySelect}
            onNavigate={handleNav}
            onQuickRoute={handleQuickRoute}
          />
        )}
        {screen === SCREENS.ROUTES && (
          <SavedRoutesPage
            onNavigate={handleNav}
            onOpenSavedRoute={handleOpenSavedRoute}
            onQuickRoute={handleQuickRoute}
          />
        )}
        {screen === SCREENS.EVENTS && (
          <EventsPage
            onNavigate={handleNav}
            onQuickRoute={handleQuickRoute}
          />
        )}
        {screen === SCREENS.FAVORITES && (
          <FavoritesPage
            onNavigate={handleNav}
            onCitySelect={handleCitySelect}
            onQuickRoute={handleQuickRoute}
          />
        )}
        {screen === SCREENS.PROFILE && (
          <ProfilePage
            userInterests={userInterests}
            onBack={() => { setScreen(SCREENS.DISCOVER); setNavTab('discover') }}
            onLogout={handleLogout}
            onNavigate={handleNav}
            onInterestsChange={setUserInterests}
          />
        )}
        {screen === SCREENS.ADMIN && (
          <AdminPanelPage onNavigate={handleNav} />
        )}
        {screen === SCREENS.CITY && (
          <CitySelector onSelect={handleCitySelect} />
        )}
        {screen === SCREENS.CITY_DETAIL && (
          <CityDetailPage
            city={selectedCity}
            onBack={handleBack}
            onCreateRoute={handleCreateRoute}
            onNavigate={handleNav}
            onQuickRoute={handleQuickRoute}
          />
        )}
        {screen === SCREENS.DATES && (
          <DateRangeScreen
            city={selectedCity}
            onSelect={handleDatesSelect}
            onBack={handleBack}
            onNavigate={handleNav}
          />
        )}
        {screen === SCREENS.SWIPE && (
          <SwipeView
            city={selectedCity}
            filters={filters}
            setFilters={setFilters}
            userInterests={userInterests}
            mode={mode}
            onModeChange={setMode}
            tripDates={tripDates}
            onComplete={handleSwipeComplete}
            onBack={handleBack}
          />
        )}
        {screen === SCREENS.ROUTE && (
          <RouteView
            city={selectedCity}
            likedPlaces={likedPlaces}
            filters={filters}
            mode={mode}
            tripDates={tripDates}
            initialSavedRoute={activeSavedRoute}
            onBack={handleBack}
            onRestart={handleRestart}
          />
        )}
      </div>

      {showBottomNav && (
        <div className="lg:hidden">
          <BottomNav active={navTab} onChange={handleNav} />
        </div>
      )}
    </div>
  )
}
