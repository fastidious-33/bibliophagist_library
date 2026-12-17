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

/**
 * GROQ for a book's `coverUrl`: the Sanity cover if there is one, else the
 * Open Library link. A cover cropped in the Studio (the Cover field's crop
 * tool) gets `?rect=left,top,width,height` in pixels, so Sanity's CDN serves
 * only the cropped part; coverSrc() above then adds the size on top. The
 * crop is stored as fractions trimmed off each edge, so it's turned into
 * pixels with the image's size. Copied in scripts/typesense/transform.mjs
 * (keep the two the same).
 */
export const COVER_URL_GROQ = `coalesce(
    select(
      defined(cover.crop) && defined(cover.asset->metadata.dimensions.width) =>
        cover.asset->url + "?rect="
          + string(round(cover.crop.left * cover.asset->metadata.dimensions.width)) + ","
          + string(round(cover.crop.top * cover.asset->metadata.dimensions.height)) + ","
          + string(round((1 - cover.crop.left - cover.crop.right) * cover.asset->metadata.dimensions.width)) + ","
          + string(round((1 - cover.crop.top - cover.crop.bottom) * cover.asset->metadata.dimensions.height)),
      cover.asset->url
    ),
    coverUrl
  )`;

/** Widths for each place a cover appears: its largest CSS width times a phone's ~2.5 pixel density. */
export const COVER_WIDTH = {
  /** Catalog, shelves, genre and story cards (45% of a phone's width, ~185 CSS px). */
  card: 480,
  /** The book page (~260 CSS px). */
  page: 720,
  /** /account's loan slips (96 CSS px). */
  slip: 192,
} as const;
