import Link from 'next/link';
import type { ReactNode } from 'react';
import Painting from '@/components/Painting';
import Breadcrumbs, { LIBRARIAN } from '@/components/Breadcrumbs';
import { monthLabel, type Place, type Region } from '@/lib/places';

/** The lists each region was first compiled from (PLAN.md, the credit). */
const FIRST_LISTS: Record<string, { title: string; url: string; date: string }> = {
  pune: {
    title: 'Pune’s Bookstore and Book Community Scene',
    url: 'https://thesaturdaybookcommunity.substack.com/p/bookstores-in-pune',
    date: 'April 2024',
  },
  goa: {
    title: 'Exploring Goa’s Literary Scene',
    url: 'https://thesaturdaybookcommunity.substack.com/p/exploring-goas-literary-scene',
    date: 'January 2025',
  },
};

/**
 * What every Book Map page shares: the banner, the title and count, the
 * All · Pune · Goa switcher, an intro, the list (`children`), and at the
 * foot the credit and how recently the places were checked.
 */
export default function MapFrame({
  active,
  regions,
  places,
  countLabel,
  intro,
  children,
}: {
  /** 'all', or the region's slug. */
  active: string;
  regions: Region[];
  places: Place[];
  countLabel: string;
  intro: string;
  children: ReactNode;
}) {
  const shown = active === 'all' ? regions : regions.filter((r) => r.slug === active);
  const lists = shown.flatMap((r) => (FIRST_LISTS[r.slug] ? [FIRST_LISTS[r.slug]] : []));
  const unchecked = places.some((p) => !p.lastChecked);
  const latest = places
    .map((p) => p.lastChecked)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1);

  const tabs = [{ slug: 'all', name: 'All', href: '/map' }, ...regions.map((r) => ({ ...r, href: `/map/${r.slug}` }))];

  return (
    <section className="section section--flush map-page">
      {/* One of the Librarian's rooms, though it keeps its /map address. */}
      <Breadcrumbs
        trail={
          active === 'all'
            ? [LIBRARIAN, { label: 'The Book Map' }]
            : [
                LIBRARIAN,
                { label: 'The Book Map', href: '/map' },
                { label: regions.find((r) => r.slug === active)?.name ?? '' },
              ]
        }
      />
      <Painting slot="map" className="map-banner" priority sizes="(max-width: 1080px) 100vw, 1080px" />

      <div className="section-heading">
        <h1>The Book Map</h1>
        <span className="section-count">{countLabel}</span>
      </div>

      {regions.length > 0 && (
        <nav className="map-regions" aria-label="Regions">
          {tabs.map((t) => (
            <Link
              key={t.slug}
              href={t.href}
              className={`map-region${t.slug === active ? ' is-active' : ''}`}
              aria-current={t.slug === active ? 'page' : undefined}
            >
              {t.name}
            </Link>
          ))}
        </nav>
      )}

      <p className="prose prose-lg">{intro}</p>

      {places.length === 0 ? <p className="room-empty">No places here yet.</p> : children}

      <p className="map-suggest">
        Know a place I&rsquo;ve missed?{' '}
        <Link href={active === 'all' ? '/map/suggest' : `/map/suggest?region=${active}`} className="read-link">
          Suggest it &rarr;
        </Link>
      </p>

      <footer className="map-credit">
        {lists.length > 0 && (
          <p>
            First compiled with The Saturday Book Community:{' '}
            {lists.map((list, i) => (
              <span key={list.url}>
                {i > 0 && ' and '}
                <a href={list.url} target="_blank" rel="noopener noreferrer">
                  <cite>{list.title}</cite>
                </a>{' '}
                ({list.date})
              </span>
            ))}
            .
          </p>
        )}
        {places.length > 0 && (
          <p>
            {unchecked
              ? 'Some places haven’t been rechecked since they were first listed.'
              : latest && `Last checked ${monthLabel(latest)}.`}
          </p>
        )}
      </footer>

      <div className="back-row">
        <Link href="/librarian" className="btn btn-secondary">
          &larr; Back to the Librarian
        </Link>
      </div>
    </section>
  );
}
