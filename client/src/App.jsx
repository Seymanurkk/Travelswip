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
import EventsPage from './pages/EventsPage'
import SavedRoutesPage from './pages/SavedRoutesPage'
import AdminPage from './pages/AdminPage'
import BottomNav from './components/BottomNav'

const SCREENS = {
  SPLASH: 'splash',
  ONBOARDING: 'onboarding',
  INTENT: 'intent',
  WELCOME: 'welcome',
  DISCOVER: 'discover',
  EVENTS: 'events',
  SAVED_ROUTES: 'savedRoutes',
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
  const [openedSavedRoute, setOpenedSavedRoute] = useState(null)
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
    maxPrice: 3, // 0..3 (3 = Tüm fiyatlar)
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
      setOpenedSavedRoute(null)
      setScreen(SCREENS.DATES)
    } else {
      setScreen(SCREENS.DISCOVER)
      setNavTab('discover')
    }
  }

  const handleDatesSelect = (range) => {
    setTripDates(range)
    setLikedPlaces([])
    setOpenedSavedRoute(null)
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
    setOpenedSavedRoute(null)
    setScreen(SCREENS.CITY_DETAIL)
  }

  const handleCreateRoute = () => {
    if (!selectedCity) return
    setLikedPlaces([])
    setOpenedSavedRoute(null)
    setScreen(SCREENS.DATES)
  }

  const handleBuildRouteFromPlaces = (placesList) => {
    if (!Array.isArray(placesList) || placesList.length === 0) return
    setLikedPlaces(placesList)
    setOpenedSavedRoute(null)
    setTripDates(null)
    setScreen(SCREENS.ROUTE)
  }

  const handleBuildRouteFromPool = (cityId, cityName, placesList) => {
    setSelectedCity({ id: cityId, name: cityName, image: placesList[0]?.image || '' })
    setLikedPlaces(placesList)
    setOpenedSavedRoute(null)
    setTripDates(null)
    setScreen(SCREENS.ROUTE)
  }

  const handleOpenSavedRoute = (routeRecord) => {
    setSelectedCity({
      id: routeRecord.cityId,
      name: routeRecord.cityName,
      image: routeRecord.cityImage,
    })
    setLikedPlaces(routeRecord.likedPlaces || [])
    setTripDates(routeRecord.tripDates || null)
    setOpenedSavedRoute(routeRecord)
    setScreen(SCREENS.ROUTE)
  }

  const handleSwipeComplete = (liked) => {
    setLikedPlaces(liked)
    setOpenedSavedRoute(null)
    setScreen(SCREENS.ROUTE)
  }

  const handleBack = () => {
    if (screen === SCREENS.ROUTE) {
      if (openedSavedRoute) {
        setOpenedSavedRoute(null)
        setScreen(SCREENS.SAVED_ROUTES)
        setNavTab('routes')
      } else {
        setScreen(SCREENS.SWIPE)
      }
    } else if (screen === SCREENS.SWIPE) setScreen(SCREENS.DATES)
    else if (screen === SCREENS.DATES) setScreen(SCREENS.CITY_DETAIL)
    else if (screen === SCREENS.CITY_DETAIL || screen === SCREENS.CITY) {
      setScreen(SCREENS.DISCOVER)
      setNavTab('discover')
    }
  }

  const handleRestart = () => {
    setSelectedCity(null)
    setLikedPlaces([])
    setOpenedSavedRoute(null)
    setScreen(SCREENS.DISCOVER)
    setNavTab('discover')
  }

  const handleLogout = () => {
    try { localStorage.removeItem(ONBOARDING_DONE_KEY) } catch {}
    setUserInterests([])
    setSelectedCity(null)
    setLikedPlaces([])
    setOpenedSavedRoute(null)
    setScreen(SCREENS.SPLASH)
  }

  // Unified navigation handler for both BottomNav (mobile) and Sidebar (desktop)
  const handleNavigate = (key) => {
    setOpenedSavedRoute(null)
    if (key === 'fab' || key === 'cities') {
      setSelectedCity(null)
      setLikedPlaces([])
      setScreen(SCREENS.CITY)
      setNavTab('discover')
      return
    }
    if (key === 'discover') {
      setNavTab('discover')
      setScreen(SCREENS.DISCOVER)
    } else if (key === 'routes') {
      setNavTab('routes')
      setScreen(SCREENS.SAVED_ROUTES)
    } else if (key === 'events') {
      setNavTab('events')
      setScreen(SCREENS.EVENTS)
    } else if (key === 'profile') {
      setNavTab('profile')
      setScreen(SCREENS.PROFILE)
    } else if (key === 'admin') {
      setNavTab('profile')
      setScreen(SCREENS.ADMIN)
    }
  }

  const showBottomNav =
    screen === SCREENS.DISCOVER ||
    screen === SCREENS.CITY ||
    screen === SCREENS.EVENTS ||
    screen === SCREENS.SAVED_ROUTES ||
    screen === SCREENS.PROFILE ||
    screen === SCREENS.ADMIN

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
            onNavigate={handleNavigate}
          />
        )}
        {screen === SCREENS.EVENTS && (
          <EventsPage onNavigate={handleNavigate} />
        )}
        {screen === SCREENS.SAVED_ROUTES && (
          <SavedRoutesPage
            onNavigate={handleNavigate}
            onOpenSavedRoute={handleOpenSavedRoute}
            onBuildRouteFromPool={handleBuildRouteFromPool}
          />
        )}
        {screen === SCREENS.PROFILE && (
          <ProfilePage
            userInterests={userInterests}
            onLogout={handleLogout}
            onNavigate={handleNavigate}
            onCitySelect={handleCitySelect}
            onOpenSavedRoute={handleOpenSavedRoute}
          />
        )}
        {screen === SCREENS.ADMIN && (
          <AdminPage onNavigate={handleNavigate} />
        )}
        {screen === SCREENS.CITY && (
          <CitySelector onSelect={handleCitySelect} onNavigate={handleNavigate} />
        )}
        {screen === SCREENS.CITY_DETAIL && (
          <CityDetailPage
            city={selectedCity}
            onBack={handleBack}
            onCreateRoute={handleCreateRoute}
            onNavigate={handleNavigate}
            onBuildRouteFromPlaces={handleBuildRouteFromPlaces}
          />
        )}
        {screen === SCREENS.DATES && (
          <DateRangeScreen
            city={selectedCity}
            onSelect={handleDatesSelect}
            onBack={handleBack}
            onNavigate={handleNavigate}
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
            initialSavedRoute={openedSavedRoute}
            onBack={handleBack}
            onRestart={handleRestart}
          />
        )}
      </div>

      {showBottomNav && (
        <div className="lg:hidden">
          <BottomNav active={navTab} onChange={handleNavigate} />
        </div>
      )}
    </div>
  )
}
