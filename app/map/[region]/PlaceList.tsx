'use client';

import { memo, useCallback, useDeferredValue, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { LANGUAGE_LABELS, PLACE_KINDS, type Place } from '@/lib/places-shared';
import { areaAliases, compact, fold, nearbyFor, searchWords } from '@/lib/place-search';
import PlacePopup, { FixLink, FlagIcon, hasMore, kindLabel, kindStyle, placeDetails, placeWhere } from './PlacePopup';

/**
 * The Book Map's list, filtered in the browser (the lists are small): an
 * Area dropdown, kind and language chips and a search (name, area, region,
 * kind, "good for"), all kept in the address
 * (?area=baner&kind=library&lang=marathi&q=gita) so a reload or a shared
 * link keeps them. The search forgives area names typed a
 * little differently, and adds nearby areas (lib/place-search.ts).
 *
 * With a `scope` (a region's name), places are grouped: areas A–Z, places
 * with no area, and Online last.
 * Without one (the All page), it's one flat list like the catalog, each
 * place showing its area and region.
 * Either way, in each list: "My club" (TSBC) first, then Librarian's
 * picks, then A–Z, closed places greyed last. (TSBC was once pinned on a
 * row of its own above everything; alone there it looked stranded.)
 * Each place is a bookmark whose shape says its kind (PlaceItem); tapping
 * one opens its pop-up (PlacePopup) with the rest. The open place is in
 * the address as #place-id, so a shared link opens it and Back closes it.
 */

/** The open place's id, from the address (#place-id); '' when none. */
function subscribeHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}
const readHash = () => {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return '';
  }
};
const noHash = () => '';

const byName = (a: Place, b: Place) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

function inAreaOrder(a: Place, b: Place) {
  if (a.myClub !== b.myClub) return a.myClub ? -1 : 1;
  if (a.closed !== b.closed) return a.closed ? 1 : -1;
  if (a.pick !== b.pick) return a.pick ? -1 : 1;
  return byName(a, b);
}

type Group = { key: string; heading: string; places: Place[] };

/** An address-friendly form of an area's name: "Budhwar Peth" → "budhwar-peth". */
const slugify = (s: string) =>
  fold(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || fold(s);

/** A place's area as the Area dropdown and ?area= name it. */
function areaKey(p: Place, regionName: string): string {
  if (p.online) return 'online';
  return p.area ? slugify(p.area) : `elsewhere-${slugify(regionName)}`;
}

type AreaOption = { key: string; label: string; count: number; rank: number };

/**
 * The Area dropdown's choices: areas with places, A–Z with their counts,
 * then "Elsewhere in …" and Online. On the All page, under each region's
 * name (A–Z), with Online on its own at the end.
 */
function areaChoices(places: Place[], scope?: string): { label: string; options: AreaOption[] }[] {
  const groups = new Map<string, Map<string, AreaOption>>();
  for (const p of places) {
    const regionName = scope ?? p.region?.name ?? '';
    const groupLabel = scope || p.online ? '' : regionName;
    const key = areaKey(p, regionName);
    if (!groups.has(groupLabel)) groups.set(groupLabel, new Map());
    const options = groups.get(groupLabel)!;
    const option = options.get(key);
    if (option) option.count += 1;
    else
      options.set(key, {
        key,
        label: p.online ? 'Online' : (p.area ?? `Elsewhere in ${regionName}`),
        count: 1,
        rank: p.online ? 2 : p.area ? 0 : 1,
      });
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'en', { sensitivity: 'base' })))
    .map(([label, options]) => ({
      label,
      options: [...options.values()].sort(
        (a, b) => a.rank - b.rank || a.label.localeCompare(b.label, 'en', { sensitivity: 'base' }),
      ),
    }));
}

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

/** "A", "A and B", "A, B and C". */
const andList = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : (items[0] ?? '');

/** Everything the search box looks through, folded once (with the area's other names). */
function searchText(p: Place): string {
  const kind = PLACE_KINDS.find((k) => k.value === p.kind);
  return fold(
    [
      p.name,
      p.area,
      ...areaAliases(p.area),
      p.online && 'online',
      p.region?.name,
      kind?.label,
      kind?.plural,
      ...p.goodFor,
    ]
      .filter(Boolean)
      .join(' | '),
  );
}

export default function PlaceList({ places, scope }: { places: Place[]; scope?: string }) {
  const grouped = Boolean(scope);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const kind = searchParams.get('kind') ?? '';
  const lang = searchParams.get('lang') ?? '';
  const [query, setQueryState] = useState(() => searchParams.get('q') ?? '');

  // The pop-up: whichever place the address names (from any list, filtered
  // out or not). Opened here, it adds a history entry, so Back closes it;
  // opened from a shared link, closing just clears the address.
  const openId = useSyncExternalStore(subscribeHash, readHash, noHash);
  const openPlace = useMemo(() => places.find((p) => p.id === openId) ?? null, [places, openId]);
  const pushed = useRef(false);
  const openPopup = useCallback((id: string) => {
    const hash = `#${encodeURIComponent(id)}`;
    // Already open: swap the page in place, so Back and ✕ still close it
    // rather than stepping back through every place looked at.
    if (readHash()) {
      window.location.replace(hash);
      return;
    }
    pushed.current = true;
    window.location.hash = hash;
  }, []);
  const closePopup = useCallback(() => {
    if (!readHash()) return;
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  }, []);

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
    [places],
  );
  // The Area dropdown; an ?area= this list doesn't have (an old link) is ignored.
  const areaGroups = useMemo(() => areaChoices(places, scope), [places, scope]);
  const areaCount = areaGroups.reduce((n, g) => n + g.options.length, 0);
  const areaParam = searchParams.get('area') ?? '';
  const area = areaGroups.some((g) => g.options.some((o) => o.key === areaParam)) ? areaParam : '';
  // The box shows each keystroke at once; the list catches up a moment
  // later, so typing stays smooth on a slow phone.
  const deferredQuery = useDeferredValue(query);

  const indexed = useMemo(() => places.map((p) => ({ place: p, text: searchText(p) })), [places]);

  // What the search finds, plus (for an area in NEARBY) the places around
  // it, named in the count line so it's clear why they're there.
  const { shown, alsoNear } = useMemo(() => {
    const words = searchWords(deferredQuery);
    const fits = (p: Place) =>
      (!kind || p.kind === kind) &&
      (!lang || p.languages.includes(lang)) &&
      (!area || areaKey(p, scope ?? p.region?.name ?? '') === area);
    const direct = indexed
      .filter(({ place: p, text }) => fits(p) && words.every((w) => text.includes(w)))
      .map(({ place }) => place);
    const nearby = nearbyFor(deferredQuery);
    if (!nearby) return { shown: direct, alsoNear: null };
    const found = new Set(direct.map((p) => p.id));
    const added = places.filter((p) => !found.has(p.id) && fits(p) && p.area && nearby.near.has(compact(p.area)));
    if (added.length === 0) return { shown: direct, alsoNear: null };
    const areas = [...new Set(added.map((p) => p.area!))].sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' }),
    );
    return { shown: [...direct, ...added], alsoNear: { area: nearby.area, areas } };
  }, [indexed, places, kind, lang, area, scope, deferredQuery]);

  const { groups, flat } = useMemo(
    () => ({
      groups: grouped ? groupPlaces(shown, scope!) : [],
      flat: grouped ? [] : [...shown].sort(inAreaOrder),
    }),
    [shown, grouped, scope],
  );
  // Each place's number in the list as shown: its page number in the pop-up.
  const pageNumbers = useMemo(
    () => new Map((grouped ? groups.flatMap((g) => g.places) : flat).map((p, i) => [p.id, i + 1])),
    [grouped, groups, flat],
  );
  const filtering = Boolean(kind || lang || area || query.trim());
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

        {areaCount > 1 && (
          <label className="map-area-pick">
            <span className="visually-hidden">Area</span>
            <select value={area} onChange={(e) => setParam('area', e.target.value)}>
              <option value="">All areas</option>
              {areaGroups.map((g) => {
                const options = g.options.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label} ({o.count})
                  </option>
                ));
                return g.label ? (
                  <optgroup key={g.label} label={g.label}>
                    {options}
                  </optgroup>
                ) : (
                  options
                );
              })}
            </select>
          </label>
        )}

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
        {alsoNear && ` · also near ${alsoNear.area}: ${andList(alsoNear.areas)}`}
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
                <PlaceItem key={p.id} place={p} showWhere onOpen={openPopup} />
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
                  <PlaceItem key={p.id} place={p} onOpen={openPopup} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <PlacePopup
        place={openPlace}
        showRegion={!grouped}
        folio={scope}
        pageNumber={openPlace ? pageNumbers.get(openPlace.id) : undefined}
        onClose={closePopup}
      />
    </>
  );
}

/**
 * A place as a kraft bookmark whose shape says its kind (globals.css,
 * .bookmark[data-kind]): bookstore, a pointed tip and a tassel; library, an
 * arched top like a reading-room window; second-hand, a dog-eared corner;
 * raddiwala, a torn edge; club, a ribbon's swallowtail. The kind is also
 * stamped at the top left in its colour.
 *
 * Only what you scan for: kind, where, name, its marks, languages and
 * stock, with Open in Maps and the "Something wrong?" flag. The name is a
 * button stretched over the whole bookmark, opening the pop-up with the
 * rest ("Read more" when there is more); Maps and the flag sit above it.
 *
 * `showWhere`: outside an area group, the region goes with the area
 * ("Baner, Pune").
 */
const PlaceItem = memo(function PlaceItem({
  place,
  showWhere = false,
  onOpen,
}: {
  place: Place;
  showWhere?: boolean;
  onOpen: (id: string) => void;
}) {
  const where = placeWhere(place, showWhere);
  const details = placeDetails(place);

  return (
    <li className={`bookmark${place.closed ? ' is-closed' : ''}`} data-kind={place.kind} style={kindStyle(place.kind)}>
      {place.kind === 'bookstore' && <span className="bookmark-tassel" aria-hidden="true" />}
      <div className="bookmark-body">
        {place.kind === 'bookstore' && <span className="bookmark-hole" aria-hidden="true" />}
        <span className="bookmark-stamp">{kindLabel(place.kind)}</span>
        {where && <p className="bookmark-where">{where}</p>}
        {place.recentlyChecked && <p className="bookmark-checked">Recently checked</p>}
        <h3 className="bookmark-name">
          <button
            type="button"
            className="bookmark-open"
            aria-haspopup="dialog"
            data-place-open={place.id}
            onClick={() => onOpen(place.id)}
          >
            {place.name}
          </button>
        </h3>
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

        <p className="bookmark-links">
          {place.mapsUrl && !place.closed && (
            <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer">
              Open in Maps<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          )}
          {hasMore(place) && (
            <span className="bookmark-more" aria-hidden="true">
              Read more
            </span>
          )}
          {/* A small flag, the usual "report this" mark, at the end of the
              row: the same spot on every shape. */}
          <FixLink place={place} />
        </p>
      </div>
    </li>
  );
});
