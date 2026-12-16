/**
 * The home page's Book Map section: d'Anville's 1752 map of India (its
 * credit is PAINTINGS.homeMap in lib/paintings.ts) with a pin at each city
 * on The Book Map (components/HomeMap.tsx).
 *
 * To add a city: find it on the map and add a line here under its
 * region's slug, as fractions of the image (0–1 from the left and from the
 * top). Until then it simply has no pin. `side` puts its tag on the left
 * when a neighbour is in the way (right otherwise).
 */
export const PIN_SPOTS: Record<string, { x: number; y: number; side?: 'left' | 'right' }> = {
  // "Puna", beside "Chocana" (Chakan).
  pune: { x: 0.1857, y: 0.4292 },
  goa: { x: 0.2011, y: 0.5523 },
};

/** One city on the map: its region, and how many open places it has. */
export type MapPin = { slug: string; name: string; count: number | null };
