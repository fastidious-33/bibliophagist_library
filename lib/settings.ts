import { revalidateTag, unstable_cache } from 'next/cache';
import { db, isDatabaseConfigured } from '@/lib/db';
import { SIGNUP_DAILY_LIMIT, signupsToday } from '@/lib/members';

/**
 * Settings the librarian changes at the desk (table `settings`,
 * db/schema.sql). Server code only.
 *
 * `signups_open` (Q1, PLAN.md): open, the site shows the Join form link;
 * closed, "Sign-ups are by invite" instead. The form, Flow 3 and the desk
 * work the same either way, so anyone sent the form can still join.
 */

export const SETTINGS_TAG = 'settings';

/** Cached until the desk changes it (and refreshed hourly in case). */
const loadSignupsOpen = unstable_cache(
  async (): Promise<boolean> => {
    const rows = await db()`select value from settings where name = 'signups_open'`;
    return (rows[0] as { value: unknown } | undefined)?.value === true;
  },
  ['signups-open'],
  { tags: [SETTINGS_TAG], revalidate: 3600 },
);

/** Whether sign-ups are open. Closed if the database can't be reached: the safer answer. */
export async function signupsOpen(): Promise<boolean> {
  if (!isDatabaseConfigured) return false;
  try {
    return await loadSignupsOpen();
  } catch (error) {
    console.error('Settings: could not read signups_open', error);
    return false;
  }
}

/**
 * Sign-ups as visitors meet them: open; closed (by invite); or open but
 * full for today (lib/members.ts SIGNUP_DAILY_LIMIT), when the Join links
 * say to try again tomorrow. Not cached: the count changes all day.
 */
export type SignupsStatus = 'open' | 'closed' | 'full';

export async function signupsStatus(): Promise<SignupsStatus> {
  if (!(await signupsOpen())) return 'closed';
  try {
    return (await signupsToday()) >= SIGNUP_DAILY_LIMIT ? 'full' : 'open';
  } catch (error) {
    // Can't count: say open; the join route still refuses past the limit.
    console.error('Settings: could not count today’s sign-ups', error);
    return 'open';
  }
}

/** Open or close sign-ups; every page sees it on its next load. */
export async function setSignupsOpen(open: boolean): Promise<void> {
  await db()`
    insert into settings (name, value, updated_at) values ('signups_open', ${JSON.stringify(open)}::jsonb, now())
    on conflict (name) do update set value = excluded.value, updated_at = now()`;
  revalidateTag(SETTINGS_TAG, { expire: 0 });
}
