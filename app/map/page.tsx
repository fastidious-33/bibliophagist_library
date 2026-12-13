import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getAllPlaces, getRegions } from '@/lib/places';
import MapFrame from './MapFrame';
import PlaceList from './[region]/PlaceList';

/**
 * The Book Map's All page: every place in every region as one searchable
 * list, like the catalog. Old /map?region=goa links go to /map/goa by a
 * redirect in next.config.js.
 */
export const metadata: Metadata = {
  title: 'The Book Map',
  description:
    'Bookstores, second-hand shops, libraries, raddiwalas and book clubs in Pune and Goa, with the librarian’s notes.',
};

// Cached like the region pages; map edits and the webhook refresh the
// `places` tag. The list filters (?kind=, ?lang=, ?q=) in the browser.
export const revalidate = 86400;

export default async function MapPage() {
  const [regions, places] = await Promise.all([getRegions(), getAllPlaces()]);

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
