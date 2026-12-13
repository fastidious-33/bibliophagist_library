/**
 * A cover's address at the width it's shown. Covers copied into Sanity
 * (tools/copy_covers.mjs) are resized by Sanity's CDN: `?w=` the width in
 * pixels (enough for sharp phone screens), WebP or AVIF
 * where the browser takes it, never enlarged. Anything else (an Open
 * Library link not yet copied) is returned as it is.
 *
 * Covers skip Vercel's resizer (`unoptimized` on their <Image>): its free
 * allowance ran out on resizing every cover (2026-12-14), and Sanity's CDN
 * does the job for nothing.
 */
export function coverSrc(url: string, width: number): string {
  if (!url.startsWith('https://cdn.sanity.io/')) return url;
  const sized = new URL(url);
  sized.searchParams.set('w', String(width));
  sized.searchParams.set('fit', 'max');
  sized.searchParams.set('auto', 'format');
  return sized.toString();
}

/** Widths for each place a cover appears: its largest CSS width times a phone's ~2.5 pixel density. */
export const COVER_WIDTH = {
  /** Catalog, shelves, genre and story cards (45% of a phone's width, ~185 CSS px). */
  card: 480,
  /** The book page (~260 CSS px). */
  page: 720,
  /** /account's loan slips (96 CSS px). */
  slip: 192,
} as const;
