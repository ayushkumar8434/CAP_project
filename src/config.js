// Backend URL. Set VITE_API_URL (for example https://your-api.onrender.com/api) when deploying.
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/$/, '')

// Backend origin without "/api", used for uploaded photos at /uploads/...
export const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '')

export const STRIPE_PUBLISHABLE_KEY =
  import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ||
  'pk_test_51QRKg22LtjXn6jyX1A2B3C4D5E6F7G8H9I0J1K2L3M4N5O6P7Q8R9S0T1U2V3W4X5Y6Z7A8B9C0D1E2F3G4H5I6J7K8L9M'

// Social accounts. Set your real URLs in .env (see .env.example). Until then these open the platform home pages.
export const SOCIAL = {
  instagram: import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com/',
  youtube: import.meta.env.VITE_YOUTUBE_URL || 'https://www.youtube.com/',
  facebook: import.meta.env.VITE_FACEBOOK_URL || 'https://www.facebook.com/',
  x: import.meta.env.VITE_X_URL || 'https://x.com/',
  linkedin: import.meta.env.VITE_LINKEDIN_URL || 'https://www.linkedin.com/',
}

// Support details shown in the footer and on the FAQ page. Leave empty to hide them.
export const SUPPORT = {
  email: import.meta.env.VITE_SUPPORT_EMAIL || '',
  phone: import.meta.env.VITE_SUPPORT_PHONE || '',
}
