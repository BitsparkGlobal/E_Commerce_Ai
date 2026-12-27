/**
 * White-label single-business deployment configuration.
 * Independent brand installations override values here or via NEXT_PUBLIC_* env vars.
 * Never store secrets or private backend credentials in this file.
 */
export const BRAND_CONFIG = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || 'FORME',
  tagline: process.env.NEXT_PUBLIC_BRAND_TAGLINE || 'Modern Luxury Apparel',
  editorialStatement: 'Tailored silhouettes engineered for effortless daily wear.',
  editorialSubtext:
    'Access your wardrobe orders, size profile, saved addresses, and exclusive seasonal releases.',
  copyright: `© ${new Date().getFullYear()} FORME. All rights reserved.`,
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@forme.local',
  currency: process.env.NEXT_PUBLIC_DEFAULT_CURRENCY || 'PKR',
  locale: process.env.NEXT_PUBLIC_DEFAULT_LOCALE || 'en-PK',
  timezone: process.env.NEXT_PUBLIC_DEFAULT_TIMEZONE || 'Asia/Karachi',
  country: process.env.NEXT_PUBLIC_DEFAULT_COUNTRY || 'Pakistan',
  authHighlights: [
    { label: '01', text: 'Private order tracking & express exchanges' },
    { label: '02', text: 'Saved garment measurements & fit guidance' },
    { label: '03', text: 'Encrypted sessions with optional two-factor security' },
  ],
  routes: {
    storefront: '/shop',
    adminHome: '/admin/dashboard',
    login: '/login',
    trackOrder: '/track-order',
  },
} as const;

export const AUTH_ROUTES = {
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  verifyEmail: '/verify-email',
  verifyOtp: '/verify-otp',
  twoFactor: '/two-factor',
  sessionExpired: '/session-expired',
  unauthorized: '/unauthorized',
  account: '/account',
  accountSecurity: '/account/security',
  accountSessions: '/account/sessions',
  changePassword: '/account/change-password',
  adminDashboard: '/admin/dashboard',
} as const;
