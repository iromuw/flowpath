import type { MetadataRoute } from 'next'

// Private pages are not disallowed here on purpose: crawlers must fetch them to see their noindex tag.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' } }
}
