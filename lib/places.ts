import { unstable_cache } from 'next/cache';
import { db, isDatabaseConfigured } from '@/lib/db';
import { sanityClient, isSanityConfigured } from '@/lib/sanity/client';

/**
 * The Book Map: regions from Sanity (`region` documents, written in Studio:
 * name, address, intro), places from Neon (`places`, db/schema.sql; moved
 * there from Sanity in Map keepers K1 so keepers can edit them, with a log).
 * A place names its region by the region's address ("pune").
 *
 * Both are cached under the `places` tag: the Sanity webhook refreshes it
 * when a region is published, and every place save at the desk or by a
 * keeper refreshes it too. Server code only.
 */

export const PLACES_TAG = 'places';

// Types and labels live in places-shared.ts, so browser code can import
// them without pulling in server code; re-exported here for server code.
import { isRecentlyChecked, type Place, type PlaceKind, type PlaceStatus, type Region } from '@/lib/places-shared';
export * from '@/lib/places-shared';

export type RegionWithPlaces = Region & { places: Place[] };

const REGIONS_QUERY = `*[_type == "region" && defined(slug.current)] | order(coalesce(order, 1e9) asc, name asc) {
  name,
  "slug": slug.current,
  intro
}`;

type Maybe<T> = T | null | undefined;

type RawRegion = { name: string; slug: string; intro?: Maybe<string> };

type PlaceRow = {
  id: string;
  name: string;
  kind: PlaceKind;
  region: string;
  area: string | null;
  online: boolean;
  maps_url: string | null;
  link: string | null;
  instagram: string | null;
  note: string | null;
  status: PlaceStatus;
  moved_to: string | null;
  languages: string[] | null;
  stock: string | null;
  good_for: string[] | null;
  club_style: string | null;
  pick: boolean;
  my_club: boolean;
  last_checked: string | null;
};

const text = (value: Maybe<string>) => value?.trim() || undefined;

function toPlace(row: PlaceRow): Place {
  const club = row.kind === 'club';
  const status: PlaceStatus = row.status === 'closed' || row.status === 'moved' ? row.status : 'active';
  return {
    id: row.id,
    name: row.name.trim(),
    kind: row.kind,
    area: text(row.area),
    online: club && row.online,
    mapsUrl: text(row.maps_url),
    link: text(row.link),
    instagram: text(row.instagram)?.replace(/^@/, ''),
    note: text(row.note),
    status,
    movedTo: status === 'moved' ? text(row.moved_to) : undefined,
    closed: status !== 'active',
    // Fields for the other kind are ignored if a place's kind was changed.
    languages: club ? [] : (row.languages ?? []),
    stock: club ? undefined : text(row.stock),
    goodFor: club ? [] : (row.good_for ?? []).map((g) => g.trim()).filter(Boolean),
    clubStyle: club ? text(row.club_style) : undefined,
    pick: row.pick,
    myClub: club && row.my_club,
    lastChecked: text(row.last_checked),
    // Worked out when the map is cached (daily, and on every save), so the
    // six months can be a day out at most.
    recentlyChecked: isRecentlyChecked(row.last_checked, todayInIndia()),
  };
}

/** Today's date in India, YYYY-MM-DD. */
function todayInIndia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

// Throw on a failure rather than return empty: a thrown call isn't cached,
// so a blip never sticks as an empty map.
const loadRegions = unstable_cache(
  async (): Promise<Region[]> => {
    const raw = await sanityClient!.fetch<RawRegion[]>(REGIONS_QUERY);
    return raw.map((r) => ({ name: r.name, slug: r.slug, intro: text(r.intro) }));
  },
  ['map-regions'],
  { tags: [PLACES_TAG], revalidate: 86400 },
);

/** Every place, with its region's address; a few hundred rows at most. */
const loadPlaces = unstable_cache(
  async (): Promise<(Place & { regionSlug: string })[]> => {
    const rows = (await db()`
      select id, name, kind, region, area, online, maps_url, link, instagram, note, status, moved_to,
             languages, stock, good_for, club_style, pick, my_club, last_checked::text as last_checked
      from places
      order by name`) as PlaceRow[];
    return rows.map((row) => ({ ...toPlace(row), regionSlug: row.region }));
  },
  ['map-places'],
  { tags: [PLACES_TAG], revalidate: 86400 },
);

async function places(): Promise<(Place & { regionSlug: string })[]> {
  return isDatabaseConfigured ? loadPlaces() : [];
}

/**
 * Every place in a region that exists, each knowing its region, for the
 * All page. Places whose region is gone from Studio are left out (the desk
 * flags them). A failure throws, so the page shows its error screen
 * rather than an empty map.
 */
export async function getAllPlaces(): Promise<Place[]> {
  if (!isSanityConfigured || !sanityClient) return [];
  const [regions, all] = await Promise.all([loadRegions(), places()]);
  const bySlug = new Map(regions.map((r) => [r.slug, r]));
  return all.flatMap(({ regionSlug, ...place }) => {
    const region = bySlug.get(regionSlug);
    return region ? [{ ...place, region: { name: region.name, slug: region.slug } }] : [];
  });
}

/** Every region, in Studio's order. Empty if Sanity can't be reached. */
export async function getRegions(): Promise<Region[]> {
  if (!isSanityConfigured || !sanityClient) return [];
  try {
    return await loadRegions();
  } catch (err) {
    console.error('Sanity fetch failed for map regions:', err);
    return [];
  }
}

/**
 * A region and its places. `null` means no such region; a failure throws,
 * so the page shows its error screen instead of "not found".
 */
export async function getRegion(slug: string): Promise<RegionWithPlaces | null> {
  if (!isSanityConfigured || !sanityClient) return null;
  const [regions, all] = await Promise.all([loadRegions(), places()]);
  const region = regions.find((r) => r.slug === slug);
  if (!region) return null;
  return {
    ...region,
    places: all.filter((p) => p.regionSlug === slug),
  };
}

/** "November 2026" from '2026-11-14'. */
export function monthLabel(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
