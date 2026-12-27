import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/shop', '/returns/policy', '/track-order'],
      disallow: ['/admin/', '/account/', '/checkout', '/cart', '/api/', '/two-factor', '/reset-password', '/verify-otp'],
    },
  };
}
