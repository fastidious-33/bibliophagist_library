import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getAllPlaces, getRegions } from '@/lib/places';
import MapFrame from './MapFrame';
import PlaceList from './[region]/PlaceList';

/**
 * The Book Map's All page: every place in every region as one searchable
 * list, like the catalog. /map?region=goa goes to /map/goa (filters after
 * the ? carry over).
 */
export const metadata: Metadata = {
  title: 'The Book Map',
  description:
    'Bookstores, second-hand shops, libraries, raddiwalas and book clubs in Pune and Goa, with the librarian’s notes.',
};

// Read ?region= on the server for the redirect; the list itself filters in
// the browser.
export const dynamic = 'force-dynamic';

export default async function MapPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await props.searchParams;
  const [regions, places] = await Promise.all([getRegions(), getAllPlaces()]);

  if (typeof params.region === 'string') {
    const asked = params.region.toLowerCase();
    const rest = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === 'region' || value === undefined) continue;
      for (const v of Array.isArray(value) ? value : [value]) rest.append(key, v);
    }
    const query = rest.toString();
    const target = regions.some((r) => r.slug === asked) ? `/map/${asked}` : '/map';
    redirect(`${target}${query ? `?${query}` : ''}`);
  }

  const names = regions.map((r) => r.name);
  const where = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? 'India');

  return (
    <MapFrame
      active="all"
      regions={regions}
      places={places}
      countLabel={`${places.length} ${places.length === 1 ? 'place' : 'places'}`}
      intro={`Bookstores, second-hand shops, libraries, raddiwalas and book clubs in ${where}, with a note where I have one. Search them all, or pick a region.`}
    >
      <Suspense fallback={<p className="catalog-count">Loading…</p>}>
        <PlaceList places={places} />
      </Suspense>
    </MapFrame>
  );
}
