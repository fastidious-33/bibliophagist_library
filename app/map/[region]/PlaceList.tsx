'use client';

import { memo, useDeferredValue, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  CLUB_STYLE_LABELS,
  LANGUAGE_LABELS,
  PLACE_KINDS,
  STOCK_LABELS,
  type Place,
  type PlaceKind,
} from '@/lib/places-shared';

/**
 * The Book Map's list, filtered in the browser (the lists are small): kind
 * and language chips and a search (name, area, region, kind, "good for"),
 * all kept in the address (?kind=library&lang=marathi&q=baner) so a reload
 * or a shared link keeps them.
 *
 * With a `scope` (a region's name), places are grouped: areas A–Z, places
 * with no area, and Online last.
 * Without one (the All page), it's one flat list like the catalog, each
 * place showing its area and region.
 * Either way, in each list: "My club" (TSBC) first, then Librarian's
 * picks, then A–Z, closed places greyed last. (TSBC was once pinned on a
 * row of its own above everything; alone there it looked stranded.)
 * Each place is a bookmark whose shape says its kind (PlaceItem).
 */

const kindLabel = (kind: PlaceKind) => PLACE_KINDS.find((k) => k.value === kind)?.label ?? kind;

/** Lowercase, without accents, so "panjim" finds "Panjim". */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const byName = (a: Place, b: Place) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

function inAreaOrder(a: Place, b: Place) {
  if (a.myClub !== b.myClub) return a.myClub ? -1 : 1;
  if (a.closed !== b.closed) return a.closed ? 1 : -1;
  if (a.pick !== b.pick) return a.pick ? -1 : 1;
  return byName(a, b);
}

type Group = { key: string; heading: string; places: Place[] };

function groupPlaces(places: Place[], regionName: string): Group[] {
  const groups = new Map<string, Group>();
  for (const place of places) {
    const key = place.online ? '~online' : place.area ? `a:${place.area.toLowerCase()}` : '~elsewhere';
    const heading = place.online ? 'Online' : (place.area ?? `Elsewhere in ${regionName}`);
    if (!groups.has(key)) groups.set(key, { key, heading, places: [] });
    groups.get(key)!.places.push(place);
  }
  const rank = (key: string) => (key === '~online' ? 2 : key === '~elsewhere' ? 1 : 0);
  return [...groups.values()]
    .sort((a, b) => rank(a.key) - rank(b.key) || a.heading.localeCompare(b.heading, 'en', { sensitivity: 'base' }))
    .map((g) => ({ ...g, places: g.places.sort(inAreaOrder) }));
}

/** Everything the search box looks through, folded once. */
function searchText(p: Place): string {
  const kind = PLACE_KINDS.find((k) => k.value === p.kind);
  return fold(
    [p.name, p.area, p.online && 'online', p.region?.name, kind?.label, kind?.plural, ...p.goodFor]
      .filter(Boolean)
      .join(' | ')
  );
}

export default function PlaceList({ places, scope }: { places: Place[]; scope?: string }) {
  const grouped = Boolean(scope);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const kind = searchParams.get('kind') ?? '';
  const lang = searchParams.get('lang') ?? '';
  const [query, setQueryState] = useState(() => searchParams.get('q') ?? '');

  /** Replace one filter in the address, without adding a history entry. */
  const setParam = (name: string, value: string) => {
    const params = new URLSearchParams(window.location.search);
    if (value) params.set(name, value);
    else params.delete(name);
    const search = params.toString();
    window.history.replaceState(null, '', search ? `${pathname}?${search}` : pathname);
  };

  const setQuery = (value: string) => {
    setQueryState(value);
    setParam('q', value.trim());
  };

  const clearAll = () => {
    setQueryState('');
    window.history.replaceState(null, '', pathname);
  };

  // Only the chips this region has a use for.
  const { kinds, languages } = useMemo(
    () => ({
      kinds: PLACE_KINDS.filter((k) => places.some((p) => p.kind === k.value)),
      languages: Object.keys(LANGUAGE_LABELS).filter((l) => places.some((p) => p.languages.includes(l))),
    }),
    [places]
  );
  // The box shows each keystroke at once; the list catches up a moment
  // later, so typing stays smooth on a slow phone.
  const deferredQuery = useDeferredValue(query);

  const indexed = useMemo(() => places.map((p) => ({ place: p, text: searchText(p) })), [places]);

  const shown = useMemo(() => {
    const words = fold(deferredQuery.trim()).split(/\s+/).filter(Boolean);
    return indexed
      .filter(
        ({ place: p, text }) =>
          (!kind || p.kind === kind) &&
          (!lang || p.languages.includes(lang)) &&
          words.every((w) => text.includes(w))
      )
      .map(({ place }) => place);
  }, [indexed, kind, lang, deferredQuery]);

  const { groups, flat } = useMemo(
    () => ({
      groups: grouped ? groupPlaces(shown, scope!) : [],
      flat: grouped ? [] : [...shown].sort(inAreaOrder),
    }),
    [shown, grouped, scope]
  );
  const filtering = Boolean(kind || lang || query.trim());
  const where = scope ?? 'every region';

  return (
    <>
      <div className="catalog-toolbar map-toolbar">
        <span className="slip-label">Search slip</span>
        <input
          type="search"
          autoComplete="off"
          spellCheck={false}
          placeholder={grouped ? 'Name, area or kind…' : 'Name, area, region or kind…'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={`Search places in ${where}`}
        />

        {kinds.length > 1 && (
          <div className="map-chips" role="group" aria-label="Kind">
            {kinds.map((k) => (
              <button
                key={k.value}
                type="button"
                className={`inbox-chip${kind === k.value ? ' is-on' : ''}`}
                aria-pressed={kind === k.value}
                onClick={() => setParam('kind', kind === k.value ? '' : k.value)}
              >
                {k.plural}
              </button>
            ))}
          </div>
        )}

        {languages.length > 1 && (
          <div className="map-chips" role="group" aria-label="Language">
            {languages.map((l) => (
              <button
                key={l}
                type="button"
                className={`inbox-chip${lang === l ? ' is-on' : ''}`}
                aria-pressed={lang === l}
                onClick={() => setParam('lang', lang === l ? '' : l)}
              >
                {LANGUAGE_LABELS[l]}
              </button>
            ))}
          </div>
        )}

        {filtering && (
          <button type="button" className="clear-filters-btn" onClick={clearAll}>
            Clear all filters
          </button>
        )}
      </div>

      <p className="catalog-count" aria-live="polite">
        {filtering
          ? `Showing ${shown.length} of ${places.length} ${places.length === 1 ? 'place' : 'places'}`
          : `${places.length} ${places.length === 1 ? 'place' : 'places'}`}
      </p>
      {/* K5: the flag is wordless on the bookmarks, so the page says once what it's for. */}
      <p className="map-flag-hint">
        <FlagIcon /> on a place: tell me if it&rsquo;s closed, moved or wrong.
      </p>

      {shown.length === 0 ? (
        <div className="catalog-empty">
          <p>Nothing matches.</p>
          <div className="btn-row">
            <button type="button" className="btn btn-secondary" onClick={clearAll}>
              Clear filters
            </button>
          </div>
        </div>
      ) : (
        <div className="map-groups">
          {flat.length > 0 && (
            <ul className="place-list">
              {flat.map((p) => (
                <PlaceItem key={p.id} place={p} showWhere />
              ))}
            </ul>
          )}
          {groups.map((g) => (
            <section key={g.key} className="map-group" aria-labelledby={`area-${g.key}`}>
              <h2 id={`area-${g.key}`} className="map-area">
                {g.heading}
                <span className="section-count">{g.places.length}</span>
              </h2>
              <ul className="place-list">
                {g.places.map((p) => (
                  <PlaceItem key={p.id} place={p} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

/** The kind's own colour (globals.css, --kind-*), for its stripe, stamp and tassel. */
const kindStyle = (kind: PlaceKind) => ({ '--kind': `var(--kind-${kind})` }) as CSSProperties;

/**
 * A place as a kraft bookmark whose shape says its kind (globals.css,
 * .bookmark[data-kind]): bookstore, a pointed tip and a tassel; library, an
 * arched top like a reading-room window; second-hand, a dog-eared corner;
 * raddiwala, a torn edge; club, a ribbon's swallowtail. The kind is also
 * stamped at the top left in its colour.
 *
 * `showWhere`: outside an area group, the region goes with the area
 * ("Baner, Pune").
 */
const PlaceItem = memo(function PlaceItem({ place, showWhere = false }: { place: Place; showWhere?: boolean }) {
  const where = place.online ? 'Online' : [place.area, showWhere ? place.region?.name : null].filter(Boolean).join(', ');
  const details = [
    place.clubStyle && CLUB_STYLE_LABELS[place.clubStyle],
    ...place.languages.map((l) => LANGUAGE_LABELS[l] ?? l),
    place.stock && STOCK_LABELS[place.stock],
  ].filter(Boolean);

  return (
    <li className={`bookmark${place.closed ? ' is-closed' : ''}`} data-kind={place.kind} style={kindStyle(place.kind)}>
      {place.kind === 'bookstore' && <span className="bookmark-tassel" aria-hidden="true" />}
      <div className="bookmark-body">
        {place.kind === 'bookstore' && <span className="bookmark-hole" aria-hidden="true" />}
        <span className="bookmark-stamp">{kindLabel(place.kind)}</span>
        {where && <p className="bookmark-where">{where}</p>}
        {place.recentlyChecked && <p className="bookmark-checked">Recently checked</p>}
        <h3 className="bookmark-name">{place.name}</h3>
        {(place.myClub || place.closed || place.pick) && (
          <div className="bookmark-marks">
            {place.myClub && <span className="status-stamp place-stamp">My club</span>}
            {place.closed && (
              <span className="status-stamp status-stamp--muted place-stamp">
                {place.status === 'moved' ? 'Moved' : 'Closed'}
              </span>
            )}
            {place.pick && !place.closed && <span className="place-pick">Librarian&rsquo;s pick</span>}
          </div>
        )}
        {details.length > 0 && <p className="bookmark-details">{details.join(' · ')}</p>}
        {place.goodFor.length > 0 && (
          <p className="bookmark-details">
            <span className="bookmark-smallcaps">Good for</span> {place.goodFor.join(', ')}
          </p>
        )}
        {place.movedTo && (
          <p className="bookmark-details">
            <span className="bookmark-smallcaps">Now at</span> {place.movedTo}
          </p>
        )}
        {place.note && <p className="bookmark-note">{place.note}</p>}

        <p className="bookmark-links">
          {place.mapsUrl && !place.closed && (
            <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer">
              Open in Maps<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          )}
          {place.link && (
            <a href={place.link} target="_blank" rel="noopener noreferrer">
              {place.kind === 'club' ? 'Join' : 'Website'}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          )}
          {place.instagram && (
            <a href={`https://www.instagram.com/${place.instagram}/`} target="_blank" rel="noopener noreferrer">
              @{place.instagram}
              <span className="visually-hidden"> on Instagram (opens in a new tab)</span>
            </a>
          )}
          {/* A small flag, the usual "report this" mark, at the end of the
              row: the same spot on every shape. */}
          <Link
            href={`/map/suggest?fix=${encodeURIComponent(place.id)}`}
            className="place-fix"
            title="Something wrong? Tell me"
          >
            <FlagIcon />
            <span className="visually-hidden">Something wrong with {place.name}? Tell me</span>
          </Link>
        </p>
      </div>
    </li>
  );
});

/** The "Something wrong?" flag: on each bookmark, and in the line above the list that explains it. */
function FlagIcon() {
  return (
    <svg className="flag-icon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" focusable="false">
      <path d="M3.5 14.5V2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path
        d="M3.5 2.6c1.6-.9 3-.9 4.4 0s2.9.9 4.6 0v6.2c-1.7.9-3.1.9-4.6 0s-2.8-.9-4.4 0"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
