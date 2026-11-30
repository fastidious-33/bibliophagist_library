import Link from 'next/link';
import { getRegions } from '@/lib/places';

/**
 * The footer's Book Map column: the map, then each region (Pune, Goa).
 * Regions come from Sanity, cached for a day and refreshed on publish, so a
 * new region joins on its own. If Sanity can't be reached, just the heading.
 */
export default async function FooterMap() {
  const regions = await getRegions();
  return (
    <nav aria-labelledby="footer-map">
      <h2 id="footer-map" className="footer-heading">
        <Link href="/map">The Book Map</Link>
      </h2>
      {regions.length > 0 && (
        <ul className="footer-links">
          {regions.map((r) => (
            <li key={r.slug}>
              <Link href={`/map/${r.slug}`}>{r.name}</Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
