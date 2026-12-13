import type { MetadataRoute } from 'next';
import { SITE_URL as BASE_URL } from '@/lib/site';
import { getBooks } from '@/lib/sanity';
import { getGenres, type Genre } from '@/lib/genres';
import { ROOMS } from '@/lib/librarian';
import { getRegions } from '@/lib/places';

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // All three at once. A Sanity blip shouldn't take the whole sitemap down:
  // the genres just drop out until the next regeneration, and getRegions
  // already answers [] when Sanity can't be reached.
  const [books, genres, regions] = await Promise.all([
    getBooks(),
    getGenres().catch((err): Genre[] => {
      console.error('Sitemap: could not load genres:', err);
      return [];
    }),
    getRegions(),
  ]);
  return [
    { url: `${BASE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE_URL}/browse`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/catalog`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/catalog/genres`, changeFrequency: 'weekly', priority: 0.7 },
    ...genres.map((g) => ({
      url: `${BASE_URL}/catalog/genres/${g.slug}`,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
    { url: `${BASE_URL}/story`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${BASE_URL}/borrow`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${BASE_URL}/sources`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${BASE_URL}/map`, changeFrequency: 'weekly', priority: 0.7 },
    ...regions.map((r) => ({
      url: `${BASE_URL}/map/${r.slug}`,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
    { url: `${BASE_URL}/librarian`, changeFrequency: 'monthly', priority: 0.5 },
    ...ROOMS.map((room) => ({
      url: `${BASE_URL}${room.href}`,
      changeFrequency: 'monthly' as const,
      priority: 0.4,
    })),
    ...books
      .filter((book) => typeof book.slug === 'string' && book.slug.length > 0)
      .map((book) => ({
        url: `${BASE_URL}/catalog/${book.slug}`,
        changeFrequency: 'monthly' as const,
        priority: 0.4,
      })),
  ];
}
