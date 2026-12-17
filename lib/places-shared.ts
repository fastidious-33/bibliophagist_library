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
  bengali: 'Bengali',
  urdu: 'Urdu',
  french: 'French',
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
  /** Checked within the last six months (K5): "Recently checked" on its bookmark. */
  recentlyChecked: boolean;
  /** Its region, filled in on the All page only. */
  region?: { name: string; slug: string };
};

export type Region = {
  name: string;
  slug: string;
  intro?: string;
};

/**
 * A place as the editors see it (Map keepers K3): every field, with its
 * region as an address ("pune") and when it was last saved, so a stale save
 * can be refused. Safe for the browser.
 */
export interface EditablePlace {
  id: string;
  name: string;
  kind: PlaceKind;
  region: string;
  area: string;
  online: boolean;
  mapsUrl: string;
  link: string;
  instagram: string;
  note: string;
  status: PlaceStatus;
  movedTo: string;
  languages: string[];
  stock: string;
  goodFor: string[];
  clubStyle: string;
  pick: boolean;
  myClub: boolean;
  lastChecked: string;
  /** Checked within the last six months (K5), worked out on the server. */
  recentlyChecked: boolean;
  /** Postgres's own text for updated_at: compared exactly on save. */
  updatedAt: string;
  // No updated_by (an editor's email): this goes to keepers' browsers.
}

/** Club styles, in the editor's order (the map shows these; "other" shows nothing). */
export const CLUB_STYLES: { value: string; label: string }[] = [
  { value: 'silent-reading', label: 'Silent reading' },
  { value: 'discussion', label: 'Discussion' },
  { value: 'genre', label: 'Genre' },
  { value: 'other', label: 'Other' },
];

/** How long a check counts as "recent" (Map keepers K5): about six months. */
export const RECENT_CHECK_DAYS = 183;

/** Whether a YYYY-MM-DD check date is recent, as of `today` (YYYY-MM-DD, India). */
export function isRecentlyChecked(lastChecked: string | null | undefined, today: string): boolean {
  if (!lastChecked || !/^\d{4}-\d{2}-\d{2}/.test(lastChecked)) return false;
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${lastChecked.slice(0, 10)}T00:00:00Z`)) / 86_400_000;
  return days >= 0 && days <= RECENT_CHECK_DAYS;
}
