// Canonical site URL, shared by metadata, sitemap, robots, and JSON-LD.
// Set NEXT_PUBLIC_SITE_URL to the real domain; on Vercel the production
// URL is picked up automatically.
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000')
