import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getRegion, getRegions } from '@/lib/places';
import MapFrame from '../MapFrame';
import PlaceList from './PlaceList';

// Places from Sanity; the webhook refreshes the `places` tag on publish.
export const revalidate = 86400;

export async function generateStaticParams() {
  const regions = await getRegions();
  return regions.map((r) => ({ region: r.slug }));
}

export async function generateMetadata(props: { params: Promise<{ region: string }> }): Promise<Metadata> {
  const { region: slug } = await props.params;
  const region = await getRegion(slug).catch(() => null);
  if (!region) return { title: 'Not found' };
  return {
    // Absolute: the site's " · Home of a Bibliophagist" would push the words
    // people search for past what Google shows, so "HoB" stands in for it.
    title: { absolute: `Bookshops, libraries and book clubs in ${region.name} · The Book Map · HoB` },
    description:
      region.intro ??
      `Bookstores, second-hand shops, libraries, raddiwalas and book clubs in ${region.name}, with the librarian’s notes.`,
  };
}

export default async function RegionPage(props: { params: Promise<{ region: string }> }) {
  const { region: slug } = await props.params;
  const [region, regions] = await Promise.all([getRegion(slug), getRegions()]);
  if (!region) notFound();

  const count = region.places.length;
  return (
    <MapFrame
      active={region.slug}
      regions={regions}
      places={region.places}
      countLabel={`${count} ${count === 1 ? 'place' : 'places'} in ${region.name}`}
      intro={
        region.intro ??
        `Bookstores, second-hand shops, libraries, raddiwalas and book clubs in ${region.name}, with a note where I have one.`
      }
    >
      <Suspense fallback={<p className="catalog-count">Loading…</p>}>
        {/* Keyed, so switching region starts with an empty search box. */}
        <PlaceList key={region.slug} places={region.places} scope={region.name} />
      </Suspense>
    </MapFrame>
  );
}
