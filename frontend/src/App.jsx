import './App.css'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './components/Navbar'
import ScrollProgress from './components/ScrollProgress'
import { WishlistProvider } from './context/Wishlist'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Hero from './components/Hero'
import BrandSection from './components/BrandSection'
import PopularPhones from './components/PopularPhones'
import SellPhone from './pages/sell/sellphone'
import PriceTicker from './components/PriceTicker'
import TrustStrip from './components/TrustStrip'
import BudgetSection from './components/BudgetSection'
import TodaysDrops from './components/TodaysDrops'
import FinalCTA from './components/FinalCTA'
import HowItWorks from './components/HowItWorks'
import Footer from './components/Footer'
import PhoneListing from './pages/PhoneListing'
import PhoneDetails from './pages/PhoneDetails'
import Cart from './pages/cart/cart'
import Checkout from './pages/checkout/Checkout'
import OrderConfirmation from './pages/checkout/OrderConfirmation'
import Orders from './pages/orders/Orders'
import Saved from './pages/saved/Saved'
import Receipt from './pages/orders/Receipt'
import Offers from './pages/offers/Offers'
import Compare from './pages/compare/Compare'
import SellerDashboard from './pages/sell/SellerDashboard'
import CompareBar from './components/CompareBar'
import MyListings from './pages/sell/MyListings'
import SellQuote from './pages/quote/SellQuote'
import SellRequests from './pages/quote/SellRequests'
import Admin from './pages/admin/Admin'
import Faq from './pages/info/Faq'
import Terms from './pages/info/Terms'
import Privacy from './pages/info/Privacy'
import RequireAuth from './components/RequireAuth'
import StripeWrapper from './components/StripeWrapper'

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
      <Navbar />
      <ScrollToHash />
      <div key={pathname} className="page-fade">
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
        <Route path="*" element={<NotFound />} />
      </Routes>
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