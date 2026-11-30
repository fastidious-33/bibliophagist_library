import { revalidateTag, unstable_cache } from 'next/cache';
import { db, isDatabaseConfigured } from '@/lib/db';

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

/** Open or close sign-ups; every page sees it on its next load. */
export async function setSignupsOpen(open: boolean): Promise<void> {
  await db()`
    insert into settings (name, value, updated_at) values ('signups_open', ${JSON.stringify(open)}::jsonb, now())
    on conflict (name) do update set value = excluded.value, updated_at = now()`;
  revalidateTag(SETTINGS_TAG, { expire: 0 });
}
