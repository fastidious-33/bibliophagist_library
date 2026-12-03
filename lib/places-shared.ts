/**
 * The Book Map's types and labels, safe for the browser: no Sanity client,
 * no cache. The map's list and the suggestion form import these;
 * lib/places.ts (server only) re-exports them.
 */

export type PlaceKind = 'bookstore' | 'second-hand' | 'library' | 'raddiwala' | 'club';

export type PlaceStatus = 'active' | 'closed' | 'moved';

/** In the order the kind chips show them. */
export const PLACE_KINDS: { value: PlaceKind; label: string; plural: string }[] = [
  { value: 'bookstore', label: 'Bookstore', plural: 'Bookstores' },
  { value: 'second-hand', label: 'Second-hand shop', plural: 'Second-hand' },
  { value: 'library', label: 'Library', plural: 'Libraries' },
  { value: 'raddiwala', label: 'Raddiwala', plural: 'Raddiwalas' },
  { value: 'club', label: 'Book club', plural: 'Book clubs' },
];

export const LANGUAGE_LABELS: Record<string, string> = {
  english: 'English',
  marathi: 'Marathi',
  hindi: 'Hindi',
  konkani: 'Konkani',
  portuguese: 'Portuguese',
  kannada: 'Kannada',
  other: 'Other languages',
};

export const CLUB_STYLE_LABELS: Record<string, string> = {
  'silent-reading': 'Silent reading',
  discussion: 'Discussion',
  genre: 'Genre',
};

export const STOCK_LABELS: Record<string, string> = {
  new: 'New books',
  used: 'Used books',
  both: 'New and used',
};

export type Place = {
  id: string;
  name: string;
  kind: PlaceKind;
  area?: string;
  online: boolean;
  mapsUrl?: string;
  link?: string;
  instagram?: string;
  note?: string;
  /** Active, closed, or moved (with where to, in `movedTo`). */
  status: PlaceStatus;
  movedTo?: string;
  /** Not active (closed or moved): greyed, at the bottom of its area. */
  closed: boolean;
  languages: string[];
  stock?: string;
  goodFor: string[];
  clubStyle?: string;
  pick: boolean;
  myClub: boolean;
  /** ISO date, 'YYYY-MM-DD'; only the month is shown. */
  lastChecked?: string;
  /** Its region, filled in on the All page only. */
  region?: { name: string; slug: string };
};

export type Region = {
  name: string;
  slug: string;
  intro?: string;
};
