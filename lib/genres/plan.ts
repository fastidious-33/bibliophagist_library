import type { Genre } from './index';
import { FAMILIES, ROOMS, familyOf } from './families';
import type { Wing } from './shared';

/**
 * The genres index's floor plan (app/catalog/genres/LibraryPlan.tsx):
 * where each genre stands in the library. Every genre appears exactly once:
 * - on both sides of the library → the Hall;
 * - in an `audience` family (Young Readers, Comics) → the balcony;
 * - in a family a room lists (ROOMS) → that room, under its family;
 * - anything else (no family yet, no side, or a family in no room) → the
 *   returns cart, waiting for a shelf.
 */

export interface PlanGenre {
  tag: string;
  slug: string;
  count: number;
}

export interface PlanFamily {
  name: string;
  genres: PlanGenre[];
}

export interface PlanRoom {
  name: string;
  families: PlanFamily[];
}

export interface LibraryPlan {
  /** Fiction's rooms, then Non-Fiction's, in ROOMS order. Empty rooms are left out. */
  fiction: PlanRoom[];
  nonFiction: PlanRoom[];
  hall: PlanGenre[];
  balcony: PlanFamily[];
  cart: PlanGenre[];
}

const plain = (g: Genre): PlanGenre => ({ tag: g.tag, slug: g.slug, count: g.count });

/** `genres` in the order they should be listed (A–Z). */
export function buildLibraryPlan(genres: Genre[]): LibraryPlan {
  const hall = genres.filter((g) => g.stamps.length === 2);
  const placed = new Set(hall.map((g) => g.slug));

  const take = (wing: Wing, family: string): PlanGenre[] => {
    const found = genres.filter(
      (g) =>
        !placed.has(g.slug) && g.stamps.length === 1 && g.stamps[0] === wing && familyOf(wing, g.tag)?.name === family,
    );
    found.forEach((g) => placed.add(g.slug));
    return found.map(plain);
  };

  const balcony = FAMILIES.filter((f) => f.audience)
    .map((f) => ({ name: f.name, genres: take(f.wing, f.name) }))
    .filter((f) => f.genres.length > 0);

  const rooms = (wing: Wing): PlanRoom[] =>
    ROOMS.filter((room) => room.wing === wing)
      .map((room) => ({
        name: room.name,
        families: room.families.map((name) => ({ name, genres: take(wing, name) })).filter((f) => f.genres.length > 0),
      }))
      .filter((room) => room.families.length > 0);

  const fiction = rooms('fiction');
  const nonFiction = rooms('non-fiction');
  const cart = genres.filter((g) => !placed.has(g.slug)).map(plain);

  return { fiction, nonFiction, hall: hall.map(plain), balcony, cart };
}
