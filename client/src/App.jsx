import { useState } from 'react'
import { useApp } from './context/AppContext'
import SplashScreen from './pages/SplashScreen'
import IntentScreen from './pages/IntentScreen'
import CitySelector from './pages/CitySelector'
import SwipeView from './pages/SwipeView'
import RouteView from './pages/RouteView'
import DiscoverPage from './pages/DiscoverPage'
import CityDetailPage from './pages/CityDetailPage'
import ProfilePage from './pages/ProfilePage'
import DateRangeScreen from './pages/DateRangeScreen'
import EventsPage from './pages/EventsPage'
import SearchPage from './pages/SearchPage'
import SavedRoutesPage from './pages/SavedRoutesPage'
import AdminPage from './pages/AdminPage'
import PlaceDetailPage from './pages/PlaceDetailPage'
import BottomNav from './components/BottomNav'

const SCREENS = {
  SPLASH: 'splash',
  INTENT: 'intent',
  DISCOVER: 'discover',
  CITIES: 'cities',
  CITY_DETAIL: 'cityDetail',
  SEARCH: 'search',
  EVENTS: 'events',
  ROUTES: 'routes',
  PROFILE: 'profile',
  ADMIN: 'admin',
  DATES: 'dates',
  SWIPE: 'swipe',
  ROUTE: 'route',
}

const ONBOARDING_DONE_KEY = 'tswipe.onboarded'

function isOnboarded() {
  try { return localStorage.getItem(ONBOARDING_DONE_KEY) === '1' } catch { return false }
}

export default function App() {
  const { cities, hobbies } = useApp()

  const [screen, setScreen] = useState(isOnboarded() ? SCREENS.DISCOVER : SCREENS.SPLASH)
  const [navTab, setNavTab] = useState('discover')
  const [selectedCity, setSelectedCity] = useState(null)
  const [likedPlaces, setLikedPlaces] = useState([])
  const [openedSavedRoute, setOpenedSavedRoute] = useState(null)
  const [detailOverlay, setDetailOverlay] = useState(null) // { place, cityName }
  const [searchParams, setSearchParams] = useState({})
  const [mode, setMode] = useState('tour')
  const [tripDates, setTripDates] = useState(null)
  const [filters, setFilters] = useState({
    category: 'all',
    maxPrice: 3,
    maxHours: 9,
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

  const handleBuildRouteWithPlaces = (city, placesList) => {
    setSelectedCity(city)
    setLikedPlaces(placesList)
    setOpenedSavedRoute(null)
    setTripDates(null)
    setScreen(SCREENS.ROUTE)
  }

  const handleOpenFeaturedRoute = (featured) => {
    const cityObj = cities.find(c => c.id === featured.cityId) || { id: featured.cityId, name: featured.cityName }
    setSelectedCity(cityObj)
    setLikedPlaces(featured.places || [])
    setOpenedSavedRoute(null)
    setTripDates(null)
    setScreen(SCREENS.ROUTE)
  }

  const handleOpenSavedRoute = (savedRt) => {
    const cityObj = cities.find(c => c.id === savedRt.cityId) || { id: savedRt.cityId, name: savedRt.cityName }
    setSelectedCity(cityObj)
    setLikedPlaces([])
    setOpenedSavedRoute(savedRt)
    setScreen(SCREENS.ROUTE)
  }

  const handleSwipeComplete = (liked) => {
    setLikedPlaces(liked)
    setOpenedSavedRoute(null)
    setScreen(SCREENS.ROUTE)
  }

  const handleNavigate = (key) => {
    markOnboarded()
    setOpenedSavedRoute(null)
    if (key === 'fab') {
      setNavTab('cities')
      setScreen(SCREENS.CITIES)
      return
    }
    setNavTab(key)
    const map = {
      discover: SCREENS.DISCOVER,
      cities:   SCREENS.CITIES,
      search:   SCREENS.SEARCH,
      events:   SCREENS.EVENTS,
      routes:   SCREENS.ROUTES,
      profile:  SCREENS.PROFILE,
      admin:    SCREENS.ADMIN,
    }
    setScreen(map[key] || SCREENS.DISCOVER)
  }

  const handleOpenSearch = (params = {}) => {
    setSearchParams(params)
    setNavTab('search')
    setScreen(SCREENS.SEARCH)
  }

  const handleBack = () => {
    if (screen === SCREENS.ROUTE) {
      if (openedSavedRoute) {
        setOpenedSavedRoute(null)
        setScreen(SCREENS.ROUTES)
        setNavTab('routes')
      } else {
        setScreen(selectedCity ? SCREENS.CITY_DETAIL : SCREENS.DISCOVER)
      }
    } else if (screen === SCREENS.SWIPE) {
      setScreen(SCREENS.DATES)
    } else if (screen === SCREENS.DATES) {
      setScreen(SCREENS.CITY_DETAIL)
    } else if (screen === SCREENS.CITY_DETAIL) {
      setScreen(SCREENS.DISCOVER)
      setNavTab('discover')
    } else {
      setScreen(SCREENS.DISCOVER)
      setNavTab('discover')
    }
  }

  const showBottomNav = [
    SCREENS.DISCOVER,
    SCREENS.CITIES,
    SCREENS.SEARCH,
    SCREENS.EVENTS,
    SCREENS.ROUTES,
    SCREENS.PROFILE,
    SCREENS.ADMIN,
  ].includes(screen)

  return (
    <div className="h-full bg-[#090614] flex flex-col">
      <div className="flex-1 min-h-0">
        {screen === SCREENS.SPLASH && (
          <SplashScreen onStart={handleSplashStart} onSignIn={handleSplashSignIn} />
        )}

        {screen === SCREENS.INTENT && (
          <IntentScreen
            city={selectedCity}
            onSelect={handleIntentSelect}
            onBack={() => setScreen(SCREENS.SPLASH)}
          />
        )}

        {screen === SCREENS.DISCOVER && (
          <DiscoverPage
            onCitySelect={handleCitySelect}
            onNavigate={handleNavigate}
            onOpenSearch={handleOpenSearch}
            onOpenPlace={(place, cityName) => setDetailOverlay({ place, cityName })}
            onOpenFeaturedRoute={handleOpenFeaturedRoute}
            onStartSwipeForCity={(city) => {
              setSelectedCity(city)
              setScreen(SCREENS.DATES)
            }}
          />
        )}

        {screen === SCREENS.CITIES && (
          <CitySelector onSelect={handleCitySelect} onNavigate={handleNavigate} />
        )}

        {screen === SCREENS.CITY_DETAIL && (
          <CityDetailPage
            city={selectedCity}
            onBack={handleBack}
            onCreateRoute={handleCreateRoute}
            onNavigate={handleNavigate}
            onOpenPlace={(place, cityName) => setDetailOverlay({ place, cityName })}
            onBuildRouteWithPlaces={handleBuildRouteWithPlaces}
          />
        )}

        {screen === SCREENS.SEARCH && (
          <SearchPage
            initialParams={searchParams}
            onNavigate={handleNavigate}
            onCitySelect={handleCitySelect}
            onOpenPlace={(place, cityName) => setDetailOverlay({ place, cityName })}
          />
        )}

        {screen === SCREENS.EVENTS && (
          <EventsPage
            onNavigate={handleNavigate}
            onOpenPlace={(place, cityName) => setDetailOverlay({ place, cityName })}
          />
        )}

        {screen === SCREENS.ROUTES && (
          <SavedRoutesPage
            onNavigate={handleNavigate}
            onOpenSavedRoute={handleOpenSavedRoute}
          />
        )}

        {screen === SCREENS.PROFILE && (
          <ProfilePage
            onNavigate={handleNavigate}
            onCitySelect={handleCitySelect}
            onOpenPlace={(place, cityName) => setDetailOverlay({ place, cityName })}
            onOpenSavedRoute={handleOpenSavedRoute}
            onBuildRouteFromPool={(placesList) => {
              const firstCityId = placesList[0]?.cityId
              const cityObj = cities.find(c => c.id === firstCityId) || { id: firstCityId || 'turkiye', name: placesList[0]?.cityName || 'Kişisel' }
              handleBuildRouteWithPlaces(cityObj, placesList)
            }}
          />
        )}

        {screen === SCREENS.ADMIN && (
          <AdminPage onNavigate={handleNavigate} />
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
            userInterests={hobbies}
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
            tripDates={tripDates}
            initialSavedRoute={openedSavedRoute}
            onBack={handleBack}
            onRestart={() => handleNavigate('discover')}
            onOpenPlace={(place, cityName) => setDetailOverlay({ place, cityName })}
          />
        )}
      </div>

      {showBottomNav && (
        <BottomNav active={navTab} onChange={handleNavigate} />
      )}

      {/* Global Mekan / Etkinlik Detay Overlay */}
      {detailOverlay && (
        <PlaceDetailPage
          place={detailOverlay.place}
          cityName={detailOverlay.cityName}
          onBack={() => setDetailOverlay(null)}
          onAddToRoute={(place) => {
            const cityObj = cities.find(c => c.id === place.cityId) || selectedCity || { id: place.cityId, name: place.cityName }
            setSelectedCity(cityObj)
            setLikedPlaces(prev => (prev.some(x => x.id === place.id) ? prev : [...prev, place]))
          }}
        />
      )}
    </div>
  )
}
