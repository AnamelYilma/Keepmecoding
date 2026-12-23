import type { MetadataRoute } from 'next';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '');

// Only pages a signed-out visitor can open.
export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteUrl) return [];
  return ['', '/about', '/mcp', '/signup', '/login', '/privacy'].map((path) => ({ url: `${siteUrl}${path}` }));
}
