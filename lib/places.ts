import { unstable_cache } from 'next/cache';
import { sanityClient, isSanityConfigured } from '@/lib/sanity/client';

/**
 * The Book Map (PLAN.md "The Book Map", C2): regions and their places, from
 * Sanity's `region` and `place` documents (library_dataset/schemaTypes).
 * Edited only in Studio; the Sanity webhook refreshes the `places` tag.
 */

export const PLACES_TAG = 'places';

// Types and labels live in places-shared.ts, so browser code can import
// them without pulling in the Sanity client; re-exported here for server code.
import type { Place, PlaceKind, Region } from '@/lib/places-shared';
export * from '@/lib/places-shared';

export type RegionWithPlaces = Region & { places: Place[] };

const REGIONS_QUERY = `*[_type == "region" && defined(slug.current)] | order(coalesce(order, 1e9) asc, name asc) {
  name,
  "slug": slug.current,
  intro
}`;

const PLACE_FIELDS = `
    "id": _id,
    name,
    kind,
    area,
    online,
    mapsUrl,
    link,
    instagram,
    note,
    status,
    languages,
    stock,
    goodFor,
    clubStyle,
    librariansPick,
    myClub,
    lastChecked`;

const REGION_QUERY = `*[_type == "region" && slug.current == $slug][0]{
  name,
  "slug": slug.current,
  intro,
  "places": *[_type == "place" && region._ref == ^._id && defined(name) && defined(kind)] | order(name asc) {${PLACE_FIELDS}
  }
}`;

// Only places whose region has an address, so every one links somewhere.
const ALL_PLACES_QUERY = `*[_type == "place" && defined(name) && defined(kind) && defined(region->slug.current)] | order(name asc) {${PLACE_FIELDS},
    "regionName": region->name,
    "regionSlug": region->slug.current
}`;

type Maybe<T> = T | null | undefined;

type RawPlace = {
  id: string;
  name: string;
  kind: PlaceKind;
  area?: Maybe<string>;
  online?: Maybe<boolean>;
  mapsUrl?: Maybe<string>;
  link?: Maybe<string>;
  instagram?: Maybe<string>;
  note?: Maybe<string>;
  status?: Maybe<string>;
  languages?: Maybe<string[]>;
  stock?: Maybe<string>;
  goodFor?: Maybe<string[]>;
  clubStyle?: Maybe<string>;
  librariansPick?: Maybe<boolean>;
  myClub?: Maybe<boolean>;
  lastChecked?: Maybe<string>;
  regionName?: Maybe<string>;
  regionSlug?: Maybe<string>;
};

type RawRegion = { name: string; slug: string; intro?: Maybe<string>; places?: RawPlace[] };

const text = (value: Maybe<string>) => value?.trim() || undefined;

function toPlace(raw: RawPlace): Place {
  const club = raw.kind === 'club';
  return {
    id: raw.id,
    name: raw.name.trim(),
    kind: raw.kind,
    area: text(raw.area),
    online: club && Boolean(raw.online),
    mapsUrl: text(raw.mapsUrl),
    link: text(raw.link),
    instagram: text(raw.instagram)?.replace(/^@/, ''),
    note: text(raw.note),
    closed: raw.status === 'closed',
    // Studio hides these for the other kind; ignore any left over from
    // a kind that was changed.
    languages: club ? [] : (raw.languages ?? []),
    stock: club ? undefined : text(raw.stock),
    goodFor: club ? [] : (raw.goodFor ?? []).map((g) => g.trim()).filter(Boolean),
    clubStyle: club ? text(raw.clubStyle) : undefined,
    pick: Boolean(raw.librariansPick),
    myClub: club && Boolean(raw.myClub),
    lastChecked: text(raw.lastChecked),
    region:
      raw.regionSlug && raw.regionName ? { name: raw.regionName, slug: raw.regionSlug } : undefined,
  };
}

// Throw on a Sanity failure rather than return empty: a thrown call isn't
// cached, so a blip never sticks as an empty map.
const loadRegions = unstable_cache(
  async (): Promise<Region[]> => {
    const raw = await sanityClient!.fetch<RawRegion[]>(REGIONS_QUERY);
    return raw.map((r) => ({ name: r.name, slug: r.slug, intro: text(r.intro) }));
  },
  ['map-regions'],
  { tags: [PLACES_TAG], revalidate: 86400 }
);

const loadRegion = unstable_cache(
  async (slug: string): Promise<RegionWithPlaces | null> => {
    const raw = await sanityClient!.fetch<RawRegion | null>(REGION_QUERY, { slug });
    if (!raw) return null;
    return {
      name: raw.name,
      slug: raw.slug,
      intro: text(raw.intro),
      places: (raw.places ?? []).map(toPlace),
    };
  },
  ['map-region'],
  { tags: [PLACES_TAG], revalidate: 86400 }
);

const loadAllPlaces = unstable_cache(
  async (): Promise<Place[]> => {
    const raw = await sanityClient!.fetch<RawPlace[]>(ALL_PLACES_QUERY);
    return raw.map(toPlace);
  },
  ['map-all-places'],
  { tags: [PLACES_TAG], revalidate: 86400 }
);

/**
 * Every place in every region, for the All page. A Sanity failure throws,
 * so the page shows its error screen rather than an empty map.
 */
export async function getAllPlaces(): Promise<Place[]> {
  if (!isSanityConfigured || !sanityClient) return [];
  return loadAllPlaces();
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
 * A region and its places. `null` means no such region; a Sanity failure
 * throws, so the page shows its error screen instead of "not found".
 */
export async function getRegion(slug: string): Promise<RegionWithPlaces | null> {
  if (!isSanityConfigured || !sanityClient) return null;
  return loadRegion(slug);
}

/** "November 2026" from '2026-11-14'. */
export function monthLabel(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
