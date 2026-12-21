/**
 * How The Book Map's search (PlaceList) finds a place filed under a
 * slightly different name than the one typed. Hand-kept, browser-safe.
 *
 * 1. Loose words ("road", "nagar", "peth"…) are optional when other words
 *    are typed: "karve nagar" finds Karve Road, "tilak rd" Tilak Road.
 *    Typed alone ("nagar"), they still have to match.
 * 2. Other names for the same area, both ways (OTHER_NAMES): "sb road"
 *    finds Senapati Bapat Rd, "margao" finds Madgaon. An area also matches
 *    without its spaces ("kalyaninagar").
 * 3. Nearby areas (NEARBY): searching an area by its full name also shows
 *    the places around it, and the count line says which ("also near
 *    Karve Nagar: Kothrud"). Mostly for areas with no places of their own.
 *
 * To add a line: write the areas as keepers wrote them on the places.
 * Case, accents, dots and spaces don't matter.
 */

/** Lowercase, without accents or dots: "panjim" finds "Panjim", "srpf" finds "S.R.P.F.". */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\./g, '')
    .toLowerCase();

/** Folded, "Rd" as "Road", without spaces or dashes: "Karve Nagar" and "karvenagar" are the same. */
export const compact = (s: string) =>
  fold(s)
    .replace(/\brd\b/g, 'road')
    .replace(/[\s-]+/g, '');

/** Words that only say what kind of place-name it is. */
const LOOSE_WORDS = new Set([
  'road',
  'rd',
  'nagar',
  'chowk',
  'peth',
  'colony',
  'lane',
  'marg',
  'path',
  'street',
  'galli',
  'gully',
]);

/** Names for the same area, each found by the others ("Rd" is read as "Road"). */
const OTHER_NAMES: string[][] = [
  ['SB Road', 'Senapati Bapat Road'],
  ['FC Road', 'Fergusson College Road'],
  ['JM Road', 'Jangli Maharaj Road'],
  ['KP', 'Koregaon Park'],
  ['Camp', 'MG Road', 'Cantonment'],
  ['Deccan', 'Deccan Gymkhana'],
  ['Budhwar Peth', 'Budhvar Peth'],
  ['Shukrawar Peth', 'Shukravar Peth'],
  ['Panjim', 'Panaji'],
  ['Madgaon', 'Margao'],
];

/**
 * Areas people search for, and the areas with places around them. Drafted
 * 2026-12-21 from the areas on the map then; correct freely.
 */
const NEARBY: { area: string; near: string[] }[] = [
  { area: 'Karve Nagar', near: ['Karve Road', 'Kothrud'] },
  { area: 'Warje', near: ['Kothrud', 'Vanaz'] },
  { area: 'Erandwane', near: ['Karve Road', 'Deccan', 'Deccan Chowk'] },
  { area: 'Shivajinagar', near: ['FC Road', 'Model Colony', 'Deccan', 'Senapati Bapat Rd'] },
  { area: 'Laxmi Road', near: ['Budhwar Peth', 'ABC Chowk', 'Narayan Peth', 'Bajirao Road', 'Papergalli'] },
  { area: 'Swargate', near: ['Parvati', 'Gultekadi', 'Shukrawar Peth', 'Sadashiv Peth'] },
  { area: 'Market Yard', near: ['Gultekadi', 'Bibwewadi'] },
  { area: 'Dhankawadi', near: ['Katraj', 'Bibwewadi', 'Sahakar Nagar'] },
  { area: 'Hadapsar', near: ['Undri', 'Kondhwa'] },
  { area: 'Koregaon Park', near: ['Kalyani Nagar', 'Camp'] },
  { area: 'Yerawada', near: ['Kalyani Nagar', 'Viman Nagar', 'Vishrantwadi'] },
  { area: 'Kharadi', near: ['Viman Nagar', 'Kalyani Nagar'] },
  { area: 'Wadgaon Sheri', near: ['Kalyani Nagar', 'Viman Nagar'] },
  { area: 'Sus', near: ['Pashan', 'Baner', 'Bavdhan'] },
  { area: 'Hinjewadi', near: ['Wakad', 'Balewadi'] },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Each group of other names, with a test for "this area is one of them" (whole words only). */
const NAME_GROUPS = OTHER_NAMES.map((names) => {
  const folded = names.map(fold);
  return {
    names: folded,
    test: new RegExp(`(^|[^a-z0-9])(${folded.map(escape).join('|')})($|[^a-z0-9])`),
  };
});

const NEARBY_BY_NAME = new Map(NEARBY.map((n) => [compact(n.area), { area: n.area, near: new Set(n.near.map(compact)) }]));

/** Extra words a place's area is also found by: its other names, and itself without spaces. */
export function areaAliases(area: string | undefined): string[] {
  if (!area) return [];
  // "Rd" counts as "Road", so "Senapati Bapat Rd" is found by "road" and joins its group.
  const folded = fold(area).replace(/\brd\b/g, 'road');
  const extra = [compact(area), folded];
  for (const group of NAME_GROUPS) if (group.test.test(folded)) extra.push(...group.names);
  return extra;
}

/** The words a search must find: loose words drop out when others are typed. */
export function searchWords(query: string): string[] {
  const words = fold(query.trim()).split(/\s+/).filter(Boolean);
  const strict = words.filter((w) => !LOOSE_WORDS.has(w));
  return strict.length > 0 ? strict : words;
}

/** If the search is an area in NEARBY ("karve nagar", "karvenagar"): its name and the areas around it. */
export function nearbyFor(query: string): { area: string; near: Set<string> } | null {
  const typed = compact(query);
  return typed ? (NEARBY_BY_NAME.get(typed) ?? null) : null;
}
