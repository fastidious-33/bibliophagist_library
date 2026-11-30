import { createHmac } from 'node:crypto';
import { db } from '@/lib/db';
import type { PlaceKind } from '@/lib/places-shared';

/**
 * Suggestions for The Book Map (PLAN.md "The Book Map", C3), from anyone,
 * no sign-in: a new place, or a problem with one on the map. Stored in
 * Neon (`place_suggestions`, db/schema.sql) and shown in the desk inbox;
 * the place itself is only changed by hand in Studio. Server code only.
 *
 * Spam: a honeypot field (checked by the form's action) and at most
 * DAILY_LIMIT suggestions per sender per day. A "sender" is a salted hash
 * of their connection's address, never the address itself, and the hash
 * is cleared after two days. Mobile networks in India often share one
 * address among many people, so the limit is generous.
 */

export const DAILY_LIMIT = 10;

export type Problem = 'closed' | 'moved' | 'wrong_link' | 'other';

export const PROBLEM_LABELS: Record<Problem, string> = {
  closed: 'It’s closed',
  moved: 'It’s moved',
  wrong_link: 'A link is wrong',
  other: 'Something else',
};

export type NewSuggestion =
  | {
      kind: 'new';
      placeName: string;
      region: string;
      area?: string;
      placeKind?: PlaceKind;
      link?: string;
      about?: string;
      fromName?: string;
    }
  | {
      kind: 'fix';
      placeId: string;
      placeName: string;
      region?: string;
      problem: Problem;
      about?: string;
      fromName?: string;
    };

/** A suggestion waiting at the desk. */
export interface PlaceSuggestion {
  id: string;
  kind: 'new' | 'fix';
  place_id: string | null;
  place_name: string;
  region: string | null;
  area: string | null;
  place_kind: PlaceKind | null;
  link: string | null;
  about: string | null;
  problem: Problem | null;
  from_name: string | null;
  created_at: string;
}

/**
 * Suggestions not yet handled, oldest first. An empty list if the table
 * isn't there yet (db/schema.sql not pasted), so the rest of the inbox
 * still works.
 */
export async function waitingSuggestions(): Promise<PlaceSuggestion[]> {
  try {
    const rows = await db()`
      select id, kind, place_id, place_name, region, area, place_kind, link, about, problem, from_name,
             created_at
      from place_suggestions
      where status = 'new'
      order by created_at asc`;
    return rows.map((row) => ({
      ...(row as PlaceSuggestion),
      created_at:
        row.created_at instanceof Date ? row.created_at.toISOString() : new Date(String(row.created_at)).toISOString(),
    }));
  } catch (err) {
    console.error('Could not read place suggestions:', err);
    return [];
  }
}

/** Done (handled in Studio) or dismissed. False if it was already handled. */
export async function closeSuggestion(id: string, outcome: 'done' | 'dismissed'): Promise<boolean> {
  const rows = await db()`
    update place_suggestions set status = ${outcome}, handled_at = now(), sender_hash = null
    where id = ${id} and status = 'new'
    returning id`;
  return rows.length > 0;
}

/** The salted hash that stands for a sender (never their address). */
export function senderHash(address: string): string {
  const salt = process.env.AUTOMATION_SECRET || 'book-map-suggestions';
  return createHmac('sha256', salt).update(address).digest('hex');
}

/**
 * Saves a suggestion, unless this sender has already sent DAILY_LIMIT in
 * the last day. Also clears sender hashes older than two days.
 */
export async function saveSuggestion(s: NewSuggestion, sender: string): Promise<'saved' | 'limited'> {
  const sql = db();
  await sql`update place_suggestions set sender_hash = null
            where sender_hash is not null and created_at < now() - interval '2 days'`;

  const [{ n }] = (await sql`select count(*)::int as n from place_suggestions
                              where sender_hash = ${sender} and created_at > now() - interval '1 day'`) as {
    n: number;
  }[];
  if (n >= DAILY_LIMIT) return 'limited';

  if (s.kind === 'new') {
    await sql`insert into place_suggestions
                (kind, place_name, region, area, place_kind, link, about, from_name, sender_hash)
              values ('new', ${s.placeName}, ${s.region}, ${s.area ?? null}, ${s.placeKind ?? null},
                      ${s.link ?? null}, ${s.about ?? null}, ${s.fromName ?? null}, ${sender})`;
  } else {
    await sql`insert into place_suggestions
                (kind, place_id, place_name, region, problem, about, from_name, sender_hash)
              values ('fix', ${s.placeId}, ${s.placeName}, ${s.region ?? null}, ${s.problem},
                      ${s.about ?? null}, ${s.fromName ?? null}, ${sender})`;
  }
  return 'saved';
}
