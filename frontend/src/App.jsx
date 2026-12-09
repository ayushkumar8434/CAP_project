import './App.css'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Suspense, lazy, useEffect } from 'react'
import Navbar from './components/Navbar'
import ScrollProgress from './components/ScrollProgress'
import { WishlistProvider } from './context/Wishlist'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import EmailBanner from './components/EmailBanner'
import OfflineBanner from './components/OfflineBanner'
import Hero from './components/Hero'
import BrandSection from './components/BrandSection'
import PopularPhones from './components/PopularPhones'
import PriceTicker from './components/PriceTicker'
import TrustStrip from './components/TrustStrip'
import BudgetSection from './components/BudgetSection'
import TodaysDrops from './components/TodaysDrops'
import FinalCTA from './components/FinalCTA'
import HowItWorks from './components/HowItWorks'
import Footer from './components/Footer'
import CompareBar from './components/CompareBar'
import RequireAuth from './components/RequireAuth'

// Pages load when they are first opened, so the first visit downloads less.
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'))
const Track = lazy(() => import('./pages/orders/Track'))
const SavedSearches = lazy(() => import('./pages/saved/SavedSearches'))
const SellPhone = lazy(() => import('./pages/sell/sellphone'))
const PhoneListing = lazy(() => import('./pages/PhoneListing'))
const PhoneDetails = lazy(() => import('./pages/PhoneDetails'))
const Cart = lazy(() => import('./pages/cart/cart'))
const Checkout = lazy(() => import('./pages/checkout/Checkout'))
const OrderConfirmation = lazy(() => import('./pages/checkout/OrderConfirmation'))
const Orders = lazy(() => import('./pages/orders/Orders'))
const Saved = lazy(() => import('./pages/saved/Saved'))
const Receipt = lazy(() => import('./pages/orders/Receipt'))
const Offers = lazy(() => import('./pages/offers/Offers'))
const Compare = lazy(() => import('./pages/compare/Compare'))
const SellerDashboard = lazy(() => import('./pages/sell/SellerDashboard'))
const MyListings = lazy(() => import('./pages/sell/MyListings'))
const SellQuote = lazy(() => import('./pages/quote/SellQuote'))
const SellRequests = lazy(() => import('./pages/quote/SellRequests'))
const Admin = lazy(() => import('./pages/admin/Admin'))
const Faq = lazy(() => import('./pages/info/Faq'))
const Terms = lazy(() => import('./pages/info/Terms'))
const Privacy = lazy(() => import('./pages/info/Privacy'))
const StripeWrapper = lazy(() => import('./components/StripeWrapper'))

function RouteFallback() {
  return (
    <div className="route-fallback" role="status" aria-live="polite">
      <span className="route-fallback-dot" aria-hidden="true" />
      Loading...
    </div>
  )
}

function ScrollToHash() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (pathname !== '/' || !hash) return undefined

    let secondFrame
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const section = document.getElementById(hash.slice(1))
        if (!section) return

        const reduceMotion = window.matchMedia(
          '(prefers-reduced-motion: reduce)',
        ).matches
        section.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
          block: 'start',
        })
      })
    })

    return () => {
      window.cancelAnimationFrame(firstFrame)
      if (secondFrame !== undefined) window.cancelAnimationFrame(secondFrame)
    }
  }, [pathname, hash])

  return null
}

function HomePage() {
  return (
    <>
      <Hero />
      <PriceTicker />
      <TrustStrip />
      <BrandSection />
      <PopularPhones />
      <BudgetSection />
      <TodaysDrops />
      <HowItWorks />
      <FinalCTA />
    </>
  )
}

function AppContent() {
  const { pathname } = useLocation()

  return (
    <>
      <ScrollProgress />
      <OfflineBanner />
      <Navbar />
      {pathname !== '/login' && <EmailBanner />}
      <ScrollToHash />
      <div key={pathname} className="page-fade">
      <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/phones" element={<RequireAuth><PhoneListing /></RequireAuth>} />
        <Route path="/phones/:id" element={<RequireAuth><PhoneDetails /></RequireAuth>} />
        <Route path="/cart" element={<RequireAuth><Cart /></RequireAuth>} />
        <Route 
          path="/checkout" 
          element={
            <RequireAuth>
              <StripeWrapper>
                <Checkout />
              </StripeWrapper>
            </RequireAuth>
          } 
        />
        <Route path="/order-confirmation" element={<RequireAuth><OrderConfirmation /></RequireAuth>} />
        <Route path="/wishlist" element={<RequireAuth><Saved /></RequireAuth>} />
        <Route path="/orders/:id/receipt" element={<RequireAuth><Receipt /></RequireAuth>} />
        <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
        <Route path="/offers" element={<RequireAuth><Offers /></RequireAuth>} />
        <Route path="/compare" element={<RequireAuth><Compare /></RequireAuth>} />
        <Route path="/seller" element={<RequireAuth><SellerDashboard /></RequireAuth>} />
        <Route path="/my-listings" element={<RequireAuth><MyListings /></RequireAuth>} />
        <Route path="/sell-quote" element={<SellQuote />} />
        <Route path="/sell-requests" element={<RequireAuth><SellRequests /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/sell" element={<RequireAuth><SellPhone /></RequireAuth>} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/track/:token" element={<Track />} />
        <Route path="/saved-searches" element={<RequireAuth><SavedSearches /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
      </div>
      {pathname !== '/login' && <Footer />}
      <CompareBar />
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <WishlistProvider>
        <AppContent />
      </WishlistProvider>
    </BrowserRouter>
  )
}

export default App