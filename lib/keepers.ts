import { db } from '@/lib/db';

/**
 * Map keepers (PLAN.md "Map keepers", K2): members trusted to keep The Book
 * Map live. A keeper is a member ticked `keeper` whose status is approved,
 * active or paused; lib/access.ts checks both on every click, so a member
 * who's declined stops being a keeper at once. Server code only; every
 * caller has already checked who's asking.
 *
 * The librarian makes or removes keepers on the member file (or from a
 * "Keeper offer" in the inbox). Members offer from /account ("Volunteer to
 * keep the map"). No emails either way.
 */

const GOOD_STANDING = ['approved', 'active', 'paused'];

/** Make a member a keeper (and close any offer they made). False if no such member, or not in good standing. */
export async function makeKeeper(memberId: string): Promise<boolean> {
  const rows = await db()`
    update members
    set keeper = true, keeper_since = coalesce(keeper_since, now()), keeper_applied_at = null
    where id = ${memberId} and status = any(${GOOD_STANDING}::text[])
    returning id`;
  return rows.length > 0;
}

/** Stop someone being a keeper (and clear any offer). False if there's no such member. */
export async function removeKeeper(memberId: string): Promise<boolean> {
  const rows = await db()`
    update members
    set keeper = false, keeper_since = null, keeper_applied_at = null
    where id = ${memberId}
    returning id`;
  return rows.length > 0;
}

/** Turn down a member's offer to keep the map. False if there was no open offer. */
export async function declineKeeperOffer(memberId: string): Promise<boolean> {
  const rows = await db()`
    update members set keeper_applied_at = null
    where id = ${memberId} and keeper_applied_at is not null and not keeper
    returning id`;
  return rows.length > 0;
}

/**
 * A member offers to keep the map. False if they're already a keeper, have
 * already offered, or aren't in good standing.
 */
export async function offerToKeep(memberId: string): Promise<boolean> {
  const rows = await db()`
    update members set keeper_applied_at = now()
    where id = ${memberId} and not keeper and keeper_applied_at is null
      and status = any(${GOOD_STANDING}::text[])
    returning id`;
  return rows.length > 0;
}

/**
 * Tidies keepers whose status is no longer good (declined, left, pending):
 * they've already lost the role in lib/access.ts; this clears the tick and
 * any offer too, so the desk shows them as they are. Runs with the inbox's
 * upkeep.
 */
export async function syncKeepers(): Promise<void> {
  await db()`
    update members
    set keeper = false, keeper_since = null, keeper_applied_at = null
    where (keeper or keeper_applied_at is not null)
      and not (status = any(${GOOD_STANDING}::text[]))`;
}
