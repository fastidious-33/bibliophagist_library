import { db } from '@/lib/db';
import { waitingSuggestions } from '@/lib/place-suggestions';
import { getInbox, type InboxKind } from '@/lib/desk-inbox';
import { syncPauses } from '@/lib/desk-loans';
import { purgeDeclined } from '@/lib/desk-members';
import { digestEmail, reminderEmail } from '@/lib/emails';
import {
  deliverEvent,
  eventBooks,
  eventDate,
  eventsEnabled,
  librarianEmail,
  sendEvent,
  type EventBook,
} from '@/lib/events';
import { SITE_URL } from '@/lib/site';
import { checkTypesense } from '@/lib/typesense/health';

/**
 * The daily run (M3-BORROWING.md §12): reminders and the librarian's
 * digest, every morning, woken by Vercel Cron and delivered by Activepieces
 * Flow 1. Also the Sunday export for the backup flow. Server code only;
 * the routes in app/api/automation/ check the secret first.
 */

/** What the daily run did, for its route's answer (and Vercel's logs). */
export interface DailyRun {
  /** Reminders picked today (one per book). */
  reminders: number;
  /** Reminder emails sent (one per member). */
  emails: number;
  /**
   * Reminder emails Activepieces didn't accept, even after retries. Their
   * reminders are unmarked, so calling the run again today sends them.
   */
  failed: number;
  /** Whether the librarian's digest went (only when something waits). */
  digest: boolean;
  /** Set when nothing could be sent (no webhook set up): reminders stay unsent for tomorrow. */
  skipped?: string;
}

/** How each kind of inbox item reads in the digest, in the inbox's order. */
const DIGEST_LABELS: [InboxKind, string][] = [
  ['overdue', 'Overdue books'],
  ['requests', 'People asking for books'],
  ['signup', 'Sign-ups'],
  ['payment', 'Payments due'],
  ['turn', 'Waited-for books back on the shelf'],
  ['set_aside', 'Set aside, not yet collected'],
  ['more_time', '"More time" asks'],
  ['change', 'Details changes'],
  ['keeper', 'Offers to keep the map'],
  ['mapcheck', 'Map changes to look over'],
];

/**
 * The morning run: the upkeep, then each member's reminders in one email,
 * then the digest to the librarian if the inbox isn't empty. Everything
 * goes out through Flow 1. Without the webhook set up, only the upkeep
 * runs: reminders aren't marked sent, so they go once it is.
 *
 * Each reminder email waits for Activepieces to accept it (deliverEvent,
 * with retries). One that still fails has its reminders unmarked, so
 * calling the run again the same day sends just those; the digest says
 * how many. (A reminder belongs to its day: "due in 3 days" isn't one
 * tomorrow, so a failure that isn't re-run that day is missed.)
 */
export async function runDaily(): Promise<DailyRun> {
  if (!eventsEnabled()) {
    await Promise.all([syncPauses(), purgeDeclined()]);
    return { reminders: 0, emails: 0, failed: 0, digest: false, skipped: 'ACTIVEPIECES_WEBHOOK_URL is not set' };
  }

  const reminders = await takeReminders();
  const byMember = new Map<string, Reminder[]>();
  for (const reminder of reminders) {
    byMember.set(reminder.to, [...(byMember.get(reminder.to) ?? []), reminder]);
  }
  const accountUrl = `${SITE_URL}/account`;
  // Every member's email at once; each waits for its own answer.
  const notSent = await Promise.all(
    [...byMember].map(async ([to, theirs]) => {
      const email = reminderEmail(theirs[0].name, theirs, accountUrl);
      const sent = await deliverEvent('reminder', {
        to,
        name: theirs[0].name,
        ...email,
        books: theirs.map((r) => r.book),
      });
      return sent ? [] : theirs;
    }),
  );
  const failedEmails = notSent.filter((theirs) => theirs.length > 0).length;
  if (failedEmails > 0) await unmarkReminders(notSent.flat());

  // The digest: the desk's own inbox, counted (takeReminders above already
  // ran the pauses and the declined clean-up, so the inbox skips those).
  // Visitors' Book Map suggestions aren't in the inbox (they're handled on
  // the Map tab, Map keepers K5), but the digest still counts them.
  // M4 T3: is search (Typesense) answering, with every book? A problem is
  // one line in the digest; the catalog meanwhile uses the Sanity search.
  // The three don't depend on each other, so they're asked at once.
  const [inbox, suggestions, search] = await Promise.all([
    getInbox({ dailyUpkeepDone: true }),
    waitingSuggestions(),
    checkTypesense().catch(() => null),
  ]);
  const counts = DIGEST_LABELS.map(([kind, label]) => ({
    label,
    count: inbox.filter((item) => item.kind === kind).length,
  }));
  counts.push({ label: 'Book Map suggestions waiting (on your Map tab)', count: suggestions.length });
  const notes = search && !search.ok ? [search.problem] : [];
  if (failedEmails > 0) {
    notes.push(
      `${failedEmails} reminder email${failedEmails === 1 ? '' : 's'} didn’t go out this morning (Activepieces didn’t accept ${failedEmails === 1 ? 'it' : 'them'}). Running the daily run again today sends ${failedEmails === 1 ? 'it' : 'them'}.`,
    );
  }
  const digest = (inbox.length > 0 || suggestions.length > 0 || notes.length > 0) && Boolean(librarianEmail());
  if (digest) {
    const email = digestEmail(counts, `${SITE_URL}/desk`, notes);
    sendEvent('desk.digest', { to: librarianEmail(), name: 'Librarian', ...email });
  }

  return { reminders: reminders.length, emails: byMember.size - failedEmails, failed: failedEmails, digest };
}

/**
 * Take back today's "sent" marks for reminders whose email didn't go, so
 * the next run today picks them again. If even this fails, it's logged:
 * those reminders are then missed, as before this existed.
 */
async function unmarkReminders(reminders: Reminder[]): Promise<void> {
  try {
    await db()`
      delete from reminders_sent r
      using unnest(${reminders.map((x) => x.loanId)}::uuid[], ${reminders.map((x) => x.kind)}::text[]) as f(loan_id, kind)
      where r.loan_id = f.loan_id and r.kind = f.kind
        and r.sent_on = (now() at time zone 'Asia/Kolkata')::date`;
  } catch (error) {
    console.error('Daily run: could not unmark reminders that failed to send', error);
  }
}

export type ReminderKind = 'due_soon' | 'due_today' | 'overdue';

export interface Reminder {
  kind: ReminderKind;
  /** The loan it's about (to unmark it if the email fails). */
  loanId: string;
  to: string;
  name: string;
  book: EventBook;
  /** "17 Dec 2026" */
  due: string;
  /** YYYY-MM-DD */
  due_on: string;
  /** Only for overdue: whole days late (7, 14, 21…). */
  days_overdue?: number;
}

/** Days before the due date for "due soon". */
export const DUE_SOON_DAYS = 3;
/** Overdue reminders go every this many days late (7, 14, 21…). */
export const OVERDUE_EVERY_DAYS = 7;

/**
 * Today's reminders, in India's days: due soon (DUE_SOON_DAYS before),
 * due today, and overdue (every OVERDUE_EVERY_DAYS days late). Runs the
 * daily upkeep first (pausing members with an overdue book, deleting
 * declined people past their 30 days).
 *
 * Each reminder is marked sent as the list is handed out (reminders_sent),
 * in the same statement that picks it, so a second call running at the
 * same time gets nothing and no one is emailed twice. If an email then
 * fails, runDaily unmarks its reminders (unmarkReminders), so a later call
 * the same day picks them again. Loans whose borrower has deleted their
 * account get none.
 */
export async function takeReminders(): Promise<Reminder[]> {
  await Promise.all([syncPauses(), purgeDeclined()]);
  const rows = (await db()`
    with today as (select (now() at time zone 'Asia/Kolkata')::date as d),
    open_loans as (
      select l.id as loan_id, l.book_id, l.book_title, m.name, m.email,
             (l.due_at at time zone 'Asia/Kolkata')::date as due_on,
             (select d from today) - (l.due_at at time zone 'Asia/Kolkata')::date as late
      from loans l join members m on m.id = l.member_id
      -- The librarian's own loans get no reminders (Map keepers K2).
      where l.returned_at is null and not m.librarian
    ),
    picked as (
      select *,
             case when late = -${DUE_SOON_DAYS}::int then 'due_soon'
                  when late = 0 then 'due_today'
                  when late > 0 and late % ${OVERDUE_EVERY_DAYS}::int = 0 then 'overdue'
             end as kind
      from open_loans
    ),
    sent as (
      insert into reminders_sent (loan_id, kind, sent_on)
      select loan_id, kind, (select d from today) from picked where kind is not null
      on conflict do nothing
      returning loan_id, kind
    )
    select p.kind, p.loan_id, p.book_id, p.book_title, p.name, p.email, p.due_on::text as due_on, p.late
    from picked p join sent s on s.loan_id = p.loan_id and s.kind = p.kind
    order by p.late desc, p.name`) as {
    kind: ReminderKind;
    loan_id: string;
    book_id: string;
    book_title: string;
    name: string;
    email: string;
    due_on: string;
    late: number;
  }[];

  const books = await eventBooks(rows.map((row) => ({ id: row.book_id, title: row.book_title })));
  return rows.map((row, index) => ({
    kind: row.kind,
    loanId: row.loan_id,
    to: row.email,
    name: row.name,
    book: books[index],
    due: eventDate(row.due_on) ?? row.due_on,
    due_on: row.due_on,
    ...(row.kind === 'overdue' ? { days_overdue: row.late } : {}),
  }));
}

/** The weekly backup's columns, in order (the Google Sheet's header row). */
export const EXPORT_COLUMNS = ['Call number', 'Title', 'Member', 'Lent', 'Due', 'Returned', 'Handover'] as const;

/**
 * Rows as CSV text: one line per row, commas between cells, and any cell
 * with a comma, quote or line break wrapped in quotes (quotes doubled), so
 * "Rich Dad, Poor Dad" stays in one cell. Lines end with \r\n, as CSV
 * expects.
 */
export function toCsv(rows: readonly (readonly string[])[]): string {
  const cell = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  return rows.map((row) => row.map(cell).join(',')).join('\r\n');
}

/**
 * The Book Map's places, for the Sunday backup's Places tab (Map keepers
 * K1): every field, since Neon is now their only home. The region is its
 * address ("pune"); lists are joined with "; ".
 */
export const PLACE_EXPORT_COLUMNS = [
  'ID',
  'Name',
  'Kind',
  'Region',
  'Area',
  'Online',
  'Status',
  'Moved to',
  'Languages',
  'New or used',
  'Good for',
  'Club style',
  'Pick',
  'My club',
  'Last checked',
  'Maps',
  'Website',
  'Instagram',
  'Note',
  'Updated',
  'Updated by',
] as const;

export async function placesForExport(): Promise<string[][]> {
  const rows = (await db()`
    select id, name, kind, region, coalesce(area, '') as area,
           case when online then 'yes' else '' end as online,
           status, coalesce(moved_to, '') as moved_to,
           array_to_string(languages, '; ') as languages, coalesce(stock, '') as stock,
           array_to_string(good_for, '; ') as good_for, coalesce(club_style, '') as club_style,
           case when pick then 'yes' else '' end as pick,
           case when my_club then 'yes' else '' end as my_club,
           coalesce(last_checked::text, '') as last_checked,
           coalesce(maps_url, '') as maps_url, coalesce(link, '') as link,
           coalesce(instagram, '') as instagram, coalesce(note, '') as note,
           (updated_at at time zone 'Asia/Kolkata')::date::text as updated,
           coalesce(updated_by, '') as updated_by
    from places
    order by region, name`) as Record<string, string>[];
  return rows.map((r) => [
    r.id,
    r.name,
    r.kind,
    r.region,
    r.area,
    r.online,
    r.status,
    r.moved_to,
    r.languages,
    r.stock,
    r.good_for,
    r.club_style,
    r.pick,
    r.my_club,
    r.last_checked,
    r.maps_url,
    r.link,
    r.instagram,
    r.note,
    r.updated,
    r.updated_by,
  ]);
}

/**
 * Every loan, oldest first, as the Sunday backup's rows: dates as
 * YYYY-MM-DD in India. A member who deleted their account appears by the
 * name kept on the loan, marked "(left)". No phone, email or address.
 */
export async function loansForExport(): Promise<string[][]> {
  const rows = (await db()`
    select l.book_id,
           l.book_title,
           coalesce(m.name, coalesce(l.member_name, 'Someone') || ' (left)') as member,
           (l.lent_at at time zone 'Asia/Kolkata')::date::text as lent,
           (l.due_at at time zone 'Asia/Kolkata')::date::text as due,
           coalesce((l.returned_at at time zone 'Asia/Kolkata')::date::text, '') as returned,
           l.handover
    from loans l left join members m on m.id = l.member_id
    order by l.lent_at`) as {
    book_id: string;
    book_title: string;
    member: string;
    lent: string;
    due: string;
    returned: string;
    handover: 'in_person' | 'courier';
  }[];
  return rows.map((row) => [
    row.book_id,
    row.book_title,
    row.member,
    row.lent,
    row.due,
    row.returned,
    row.handover === 'courier' ? 'Courier' : 'In person',
  ]);
}
