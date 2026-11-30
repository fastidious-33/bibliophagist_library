import type { Metadata } from 'next';
import Breadcrumbs, { LIBRARIAN } from '@/components/Breadcrumbs';
import { getAllPlaces, getRegions } from '@/lib/places';
import SuggestForm from './SuggestForm';

export const metadata: Metadata = {
  title: 'Suggest a place · The Book Map',
  description: 'Tell the librarian about a bookshop, library, raddiwala or book club for The Book Map.',
  robots: { index: false },
};

/**
 * The Book Map's suggestion form (C3). /map/suggest suggests a new place
 * (?region=goa picks the region); /map/suggest?fix=<id> reports a problem
 * with a place already on the map. An unknown ?fix= falls back to a new
 * suggestion.
 */
export default async function SuggestPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await props.searchParams;
  const fixId = typeof params.fix === 'string' ? params.fix : undefined;
  const [regions, places] = await Promise.all([getRegions(), fixId ? getAllPlaces() : Promise.resolve([])]);
  const place = fixId ? places.find((p) => p.id === fixId) : undefined;
  const asked = typeof params.region === 'string' ? params.region : undefined;
  const region = regions.some((r) => r.slug === asked) ? asked : undefined;

  const title = place ? 'Something wrong?' : 'Suggest a place';
  const where = place
    ? place.online
      ? 'Online'
      : [place.area, place.region?.name].filter(Boolean).join(', ')
    : '';

  return (
    <section className="section section--flush">
      <Breadcrumbs trail={[LIBRARIAN, { label: 'The Book Map', href: '/map' }, { label: title }]} />
      <div className="section-heading">
        <h1>{title}</h1>
      </div>

      <p className="prose prose-lg">
        {place
          ? 'Tell me what’s changed and I’ll fix it on the map.'
          : `Know a bookshop, library, raddiwala or book club in ${regions.map((r) => r.name).join(' or ') || 'one of the regions'} that isn’t on the map? Tell me about it and I’ll add it once I’ve checked.`}
      </p>

      {place ? (
        <SuggestForm mode="fix" place={{ id: place.id, name: place.name, where }} />
      ) : regions.length > 0 ? (
        <SuggestForm mode="new" regions={regions.map((r) => ({ slug: r.slug, name: r.name }))} region={region} />
      ) : (
        <p className="room-empty">Suggestions are closed just now. Please try again later.</p>
      )}
    </section>
  );
}
