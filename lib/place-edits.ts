import { randomUUID } from 'node:crypto';
import type { NeonQueryPromise } from '@neondatabase/serverless';
import type { Actor } from '@/lib/access';
import { db } from '@/lib/db';
import {
  CLUB_STYLES,
  isRecentlyChecked,
  LANGUAGE_LABELS,
  PLACE_KINDS,
  type EditablePlace,
  type PlaceKind,
  type PlaceStatus,
} from '@/lib/places-shared';

/**
 * Editing The Book Map (PLAN.md "Map keepers", K3). Server code only; the
 * actions (app/map/edit-actions.ts) check the role with requireAccess()
 * before calling these, and pass the actor.
 *
 * Every change saves the place and writes its `place_changes` row in ONE
 * statement, so there's never a change without its log line, or the
 * reverse. Each log line keeps the whole place before and after (as JSON),
 * which is what Undo puts back.
 *
 * A save names the `updated_at` it started from; if the place was saved
 * since, the save is refused ("Someone just changed this; reload") rather
 * than overwriting it. Undo is refused when the place has a newer change.
 */

/** The places columns a change may set (everything but id and the timestamps). */
const COLUMNS = [
  'name',
  'kind',
  'region',
  'area',
  'online',
  'maps_url',
  'link',
  'instagram',
  'note',
  'status',
  'moved_to',
  'languages',
  'stock',
  'good_for',
  'club_style',
  'pick',
  'my_club',
  'last_checked',
  'lat',
  'lng',
] as const;

/** What only the librarian may change: the librarian's note, picks and the "My club" pin. */
const CURATED = ['note', 'pick', 'my_club'] as const;

type Row = Record<string, unknown>;

export type EditResult = { ok: true; id: string } | { ok: false; error: string };

const STALE = 'Someone just changed this place. Reload to see their change, then try again.';
const GONE = 'That place isn’t on the map any more.';

/** Today's date in India, YYYY-MM-DD. */
function todayInIndia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

const text = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null;
  const t = value.replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
};

/** A web address with https:// added if left off; null if empty; false if it isn't one. */
function webLink(value: unknown): string | null | false {
  const raw = text(value, 400);
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.includes('.') ? url.toString() : false;
  } catch {
    return false;
  }
}

function toEditable(row: Row): EditablePlace {
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    id: s(row.id),
    name: s(row.name),
    kind: row.kind as PlaceKind,
    region: s(row.region),
    area: s(row.area),
    online: Boolean(row.online),
    mapsUrl: s(row.maps_url),
    link: s(row.link),
    instagram: s(row.instagram),
    note: s(row.note),
    status: row.status as PlaceStatus,
    movedTo: s(row.moved_to),
    languages: (row.languages as string[] | null) ?? [],
    stock: s(row.stock),
    goodFor: (row.good_for as string[] | null) ?? [],
    clubStyle: s(row.club_style),
    pick: Boolean(row.pick),
    myClub: Boolean(row.my_club),
    lastChecked: s(row.last_checked),
    recentlyChecked: isRecentlyChecked(s(row.last_checked), todayInIndia()),
    updatedAt: s(row.updated_at),
    // Not updated_by: this goes to keepers' browsers, and it's someone's
    // email. Who changed what stays in the map log at the desk.
  };
}

const SELECT = `id, name, kind, region, area, online, maps_url, link, instagram, note, status, moved_to,
  languages, stock, good_for, club_style, pick, my_club, last_checked::text as last_checked, lat, lng,
  updated_at::text as updated_at, updated_by`;

/** Every place, for the editors' lists, by region then name. */
export async function placesForEditing(): Promise<EditablePlace[]> {
  const rows = await db().query(`select ${SELECT} from places order by region, lower(name)`);
  return (rows as Row[]).map(toEditable);
}

export async function rawPlace(id: string): Promise<Row | null> {
  const rows = await db().query(`select ${SELECT} from places where id = $1`, [id]);
  return (rows[0] as Row | undefined) ?? null;
}

/**
 * The fields a form sent, checked and tidied into place columns. `regions`
 * are the addresses that exist in Studio; a place may keep a region that
 * has since gone (so it can still be edited), but can't move to one.
 */
export function cleanFields(
  input: Record<string, unknown>,
  regions: string[],
  current: Row | null,
): { ok: true; fields: Row } | { ok: false; error: string } {
  const name = text(input.name, 120);
  if (!name) return { ok: false, error: 'Add the place’s name.' };
  const kind = input.kind as PlaceKind;
  if (!PLACE_KINDS.some((k) => k.value === kind)) return { ok: false, error: 'Pick what kind of place it is.' };
  const region = text(input.region, 40);
  if (!region || !(regions.includes(region) || region === current?.region)) {
    return { ok: false, error: 'Pick a region.' };
  }
  const status = (['active', 'closed', 'moved'] as const).find((s) => s === input.status) ?? 'active';
  const mapsUrl = webLink(input.maps_url);
  const link = webLink(input.link);
  if (mapsUrl === false || link === false) return { ok: false, error: 'A link doesn’t look like a web address.' };
  const instagram =
    text(input.instagram, 60)
      ?.replace(/^@/, '')
      .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
      .replace(/\/.*$/, '') ?? null;
  if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) {
    return { ok: false, error: 'Instagram: just the handle, like literatigoa.' };
  }
  const club = kind === 'club';
  const languages = club
    ? []
    : ((Array.isArray(input.languages) ? input.languages : []) as unknown[]).filter(
        (l): l is string => typeof l === 'string' && l in LANGUAGE_LABELS,
      );
  const goodFor = club
    ? []
    : (typeof input.good_for === 'string' ? input.good_for.split(',') : [])
        .map((g) => g.trim().slice(0, 40))
        .filter(Boolean);
  if (goodFor.length > 2) return { ok: false, error: '“Good for”: one or two at most.' };
  const stock = !club && ['new', 'used', 'both'].includes(input.stock as string) ? (input.stock as string) : null;
  const clubStyle = club && CLUB_STYLES.some((c) => c.value === input.club_style) ? (input.club_style as string) : null;
  // "I've checked this place recently" (K5): ticked keeps a check that's
  // still recent (so saving other edits doesn't move its date) or sets
  // today; unticked clears a recent one; a lapsed check just stays lapsed.
  const today = todayInIndia();
  const was = typeof current?.last_checked === 'string' ? (current.last_checked as string) : null;
  const wasRecent = isRecentlyChecked(was, today);
  const lastChecked = input.recently_checked ? (wasRecent ? was : today) : wasRecent ? null : was;

  return {
    ok: true,
    fields: {
      name,
      kind,
      region,
      area: club && input.online ? null : text(input.area, 80),
      online: club && Boolean(input.online),
      maps_url: mapsUrl,
      link,
      instagram,
      note: text(input.note, 600),
      status,
      moved_to: status === 'moved' ? text(input.moved_to, 200) : null,
      languages,
      stock,
      good_for: goodFor,
      club_style: clubStyle,
      pick: Boolean(input.pick),
      my_club: club && Boolean(input.my_club),
      last_checked: lastChecked,
      lat: current?.lat ?? null,
      lng: current?.lng ?? null,
    },
  };
}

/** The columns' SET list and values, numbered from $start. */
function setList(fields: Row, start: number): { sql: string; values: unknown[] } {
  const values: unknown[] = [];
  const parts = COLUMNS.map((col) => {
    values.push(fields[col] ?? null);
    const n = start + values.length - 1;
    const cast = col === 'languages' || col === 'good_for' ? '::text[]' : col === 'last_checked' ? '::date' : '';
    return `${col} = $${n}${cast}`;
  });
  return { sql: parts.join(', '), values };
}

/**
 * Save a place's fields. A keeper's save keeps the librarian's own fields
 * (note, pick, pin) as they were, whatever the form sent.
 */
export async function updatePlace(
  actor: Actor,
  id: string,
  expectedUpdatedAt: string,
  fields: Row,
  action: 'edit' | 'status' | 'checked',
): Promise<EditResult> {
  const current = await rawPlace(id);
  if (!current) return { ok: false, error: GONE };
  if (current.updated_at !== expectedUpdatedAt) return { ok: false, error: STALE };

  const merged: Row = { ...current, ...fields };
  if (actor.role !== 'librarian') for (const col of CURATED) merged[col] = current[col];

  const set = setList(merged, 5);
  const rows = await db().query(
    `with old as (
       select to_jsonb(p) as row from places p where p.id = $1 and p.updated_at::text = $2
     ),
     upd as (
       update places p set ${set.sql}, updated_at = now(), updated_by = $3
       where p.id = $1 and p.updated_at::text = $2
       returning to_jsonb(p) as row
     )
     insert into place_changes (place_id, action, changed_by, before, after)
     select $1, $4, $3, old.row, upd.row from old, upd
     returning id`,
    [id, expectedUpdatedAt, actor.email, action, ...set.values],
  );
  return rows.length > 0 ? { ok: true, id } : { ok: false, error: STALE };
}

/** Add a place; returns its new id. */
export async function addPlace(actor: Actor, fields: Row): Promise<EditResult> {
  const id = randomUUID();
  const merged: Row = { ...fields };
  if (actor.role !== 'librarian') for (const col of CURATED) merged[col] = col === 'note' ? null : false;
  const values = COLUMNS.map((col) => merged[col] ?? null);
  const placeholders = COLUMNS.map((col, i) => {
    const cast = col === 'languages' || col === 'good_for' ? '::text[]' : col === 'last_checked' ? '::date' : '';
    return `$${i + 3}${cast}`;
  });
  await db().query(
    `with ins as (
       insert into places (id, ${COLUMNS.join(', ')}, updated_by)
       values ($1, ${placeholders.join(', ')}, $2)
       returning to_jsonb(places) as row
     )
     insert into place_changes (place_id, action, changed_by, before, after)
     select $1, 'add', $2, null, ins.row from ins`,
    [id, actor.email, ...values],
  );
  return { ok: true, id };
}

/** Delete a place (the librarian only). The log keeps the whole place, so Undo can bring it back. */
export async function deletePlace(actor: Actor, id: string, expectedUpdatedAt: string): Promise<EditResult> {
  const rows = await db().query(
    `with del as (
       delete from places p where p.id = $1 and p.updated_at::text = $2
       returning to_jsonb(p) as row
     )
     insert into place_changes (place_id, action, changed_by, before, after)
     select $1, 'delete', $3, del.row, null from del
     returning id`,
    [id, expectedUpdatedAt, actor.email],
  );
  if (rows.length > 0) return { ok: true, id };
  return (await rawPlace(id)) ? { ok: false, error: STALE } : { ok: false, error: GONE };
}

/**
 * Undo one change (the librarian only): put the place back as it was
 * before it. An undone add removes the place; an undone delete brings it
 * back. Refused if the place has a newer change (undo that first), or if
 * this change was already undone.
 */
export async function undoChange(actor: Actor, changeId: string): Promise<EditResult> {
  const sql = db();
  const found = await sql`
    select c.id, c.place_id, c.action, c.before, c.after,
           exists (select 1 from place_changes n
                   where n.place_id = c.place_id and n.created_at > c.created_at) as newer,
           exists (select 1 from place_changes u where u.undo_of = c.id) as undone
    from place_changes c where c.id = ${changeId}`;
  const change = found[0] as
    | {
        id: string;
        place_id: string;
        action: string;
        before: Row | null;
        after: Row | null;
        newer: boolean;
        undone: boolean;
      }
    | undefined;
  if (!change) return { ok: false, error: 'That change isn’t in the log.' };
  if (change.action === 'undo') return { ok: false, error: 'That line is itself an undo.' };
  if (change.undone) return { ok: false, error: 'Already undone.' };
  if (change.newer) return { ok: false, error: 'There’s a newer change to this place. Undo that first.' };

  const id = change.place_id;
  const before = change.before;
  let undo: NeonQueryPromise<false, false>;
  if (!before) {
    // Undo an add: remove the place.
    undo = sql.query(
      `with del as (delete from places p where p.id = $1 returning to_jsonb(p) as row)
       insert into place_changes (place_id, action, changed_by, before, after, undo_of)
       select $1, 'undo', $2, del.row, null, $3 from del
       returning id`,
      [id, actor.email, change.id],
    );
  } else if (!change.after) {
    // Undo a delete: bring the place back exactly as it was.
    undo = sql.query(
      `with ins as (
         insert into places
         select * from jsonb_populate_record(null::places, $2::jsonb)
         on conflict (id) do nothing
         returning to_jsonb(places) as row
       )
       insert into place_changes (place_id, action, changed_by, before, after, undo_of)
       select $1, 'undo', $3, null, ins.row, $4 from ins
       returning id`,
      [id, JSON.stringify(before), actor.email, change.id],
    );
  } else {
    // Undo an edit, a status change or a check: the fields go back to "before".
    const set = setList(before, 4);
    undo = sql.query(
      `with old as (select to_jsonb(p) as row from places p where p.id = $1),
       upd as (
         update places p set ${set.sql}, updated_at = now(), updated_by = $2
         where p.id = $1
         returning to_jsonb(p) as row
       )
       insert into place_changes (place_id, action, changed_by, before, after, undo_of)
       select $1, 'undo', $2, old.row, upd.row, $3 from old, upd
       returning id`,
      [id, actor.email, change.id, ...set.values],
    );
  }

  // Undoing a change counts as having looked at it (its check card clears).
  // One transaction with the undo: if the undo fails, neither happens.
  const markReviewed = sql`update place_changes set reviewed_at = coalesce(reviewed_at, now()) where id = ${change.id}`;
  let undone: Record<string, unknown>[];
  try {
    [undone] = await sql.transaction([undo, markReviewed]);
  } catch (error) {
    // Someone undid it a moment ago (place_changes_undo_of_idx, db/schema.sql).
    if (isUniqueViolation(error)) return { ok: false, error: 'Already undone.' };
    throw error;
  }
  // As before: an edit whose place is gone is reported; an add whose place
  // is already gone, or a delete whose place is back, had nothing to do.
  if (undone.length === 0 && before && change.after) return { ok: false, error: GONE };
  return { ok: true, id };
}

/** A unique index refused the row (Postgres 23505). */
function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505';
}

/** One line of the map log, with the changer's name if they're a member. */
export interface LogLine {
  id: string;
  placeId: string;
  placeName: string;
  action: 'add' | 'edit' | 'status' | 'checked' | 'delete' | 'undo';
  changedBy: string;
  who: string;
  at: string;
  /** "Status: Active → Closed", one per changed field. */
  changes: string[];
  undone: boolean;
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Name',
  kind: 'Kind',
  region: 'Region',
  area: 'Area',
  online: 'Online',
  maps_url: 'Maps link',
  link: 'Website',
  instagram: 'Instagram',
  note: 'Note',
  status: 'Status',
  moved_to: 'Now at',
  languages: 'Languages',
  stock: 'New or used',
  good_for: 'Good for',
  club_style: 'Club style',
  pick: 'Pick',
  my_club: 'My club',
  last_checked: 'Last checked',
};

function show(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  const t = String(value);
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
}

function describe(before: Row | null, after: Row | null): string[] {
  if (!before || !after) return [];
  return Object.keys(FIELD_LABELS)
    .filter((key) => JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null))
    .map((key) => `${FIELD_LABELS[key]}: ${show(before[key])} → ${show(after[key])}`);
}

/**
 * How far back the map logs reach (the desk's Map page, the keepers' "Your
 * recent changes"): the last month by default, the last six months on
 * "Show older changes", never further on the site. Older changes stay in
 * place_changes (Neon); keepers can ask the librarian for a copy.
 */
export const MAP_LOG_RECENT = '30 days';
export const MAP_LOG_OLDEST = '6 months';
/** At most this many lines, so a busy six months can't make the page huge. */
export const MAP_LOG_CAP = 500;

/**
 * The map log, newest first. `by` limits it to one person's changes (the
 * keepers' "Your recent changes"); `within` to a Postgres interval back
 * from now (MAP_LOG_RECENT, MAP_LOG_OLDEST); `limit` caps it.
 */
export async function mapLog({
  by,
  within,
  limit = 60,
}: { by?: string; within?: string; limit?: number } = {}): Promise<LogLine[]> {
  const rows = await db()`
    select c.id, c.place_id, c.action, c.changed_by, c.before, c.after, to_json(c.created_at)#>>'{}' as at,
           coalesce(c.after->>'name', c.before->>'name', '(unnamed)') as place_name,
           exists (select 1 from place_changes u where u.undo_of = c.id) as undone,
           (select m.name from members m where lower(m.email) = lower(c.changed_by) limit 1) as member_name
    from place_changes c
    where (${by ?? null}::text is null or lower(c.changed_by) = lower(${by ?? null}))
      and (${within ?? null}::interval is null or c.created_at > now() - ${within ?? null}::interval)
    order by c.created_at desc
    limit ${limit}`;
  return (rows as Row[]).map((r) => ({
    id: r.id as string,
    placeId: r.place_id as string,
    placeName: r.place_name as string,
    action: r.action as LogLine['action'],
    changedBy: r.changed_by as string,
    who: (r.member_name as string | null) ?? (r.changed_by as string),
    at: r.at as string,
    changes: describe(r.before as Row | null, r.after as Row | null),
    undone: Boolean(r.undone),
  }));
}

/**
 * How many changes are older than MAP_LOG_RECENT but within MAP_LOG_OLDEST
 * (one person's, with `by`): the number on "Show older changes", which only
 * shows when it's above 0.
 */
export async function olderMapChanges({ by }: { by?: string } = {}): Promise<number> {
  const [row] = await db()`
    select count(*)::int as n
    from place_changes c
    where (${by ?? null}::text is null or lower(c.changed_by) = lower(${by ?? null}))
      and c.created_at <= now() - ${MAP_LOG_RECENT}::interval
      and c.created_at > now() - ${MAP_LOG_OLDEST}::interval`;
  return (row?.n as number) ?? 0;
}

/** The keepers, for the desk's Map page. */
export async function keepersList(): Promise<{ id: string; name: string; since: string | null }[]> {
  const rows = await db()`
    select id, name, to_json(keeper_since)#>>'{}' as since from members
    where keeper and status in ('approved', 'active', 'paused')
    order by lower(name)`;
  return rows as { id: string; name: string; since: string | null }[];
}

/**
 * Undo everything one person changed on the map since a date (India time),
 * newest first, so each undo finds itself the latest change to its place.
 * A change someone else has built on since is left alone (counted as
 * refused); the librarian can look at those in the log.
 */
export async function undoAllSince(
  actor: Actor,
  email: string,
  since: string,
): Promise<{ undone: number; refused: number }> {
  const rows = await db()`
    select c.id from place_changes c
    where lower(c.changed_by) = lower(${email})
      and c.action <> 'undo'
      and c.created_at >= (${since}::date)::timestamp at time zone 'Asia/Kolkata'
      and not exists (select 1 from place_changes u where u.undo_of = c.id)
    order by c.created_at desc`;
  let undone = 0;
  let refused = 0;
  for (const { id } of rows as { id: string }[]) {
    const result = await undoChange(actor, id);
    if (result.ok) undone++;
    else refused++;
  }
  return { undone, refused };
}

/** How many map changes someone has made (not undone), and when the latest was: for their member file. */
export async function changeStats(email: string): Promise<{ count: number; last: string | null }> {
  const rows = await db()`
    select count(*)::int as count, to_json(max(c.created_at))#>>'{}' as last
    from place_changes c
    where lower(c.changed_by) = lower(${email}) and c.action <> 'undo'
      and not exists (select 1 from place_changes u where u.undo_of = c.id)`;
  const row = rows[0] as { count: number; last: string | null };
  return { count: row.count, last: row.last };
}

/** A keeper's change waiting for the librarian's look (Map keepers K4). */
export interface ReviewLine extends LogLine {
  /** The day it happened, in India (YYYY-MM-DD): check cards group by it. */
  day: string;
  memberId: string | null;
}

/**
 * Changes nobody has looked at yet, oldest first: everyone's but the
 * librarian's own (hers never need checking), undo lines aside. The inbox
 * groups them into check cards.
 */
export async function changesToReview(librarianEmails: string[]): Promise<ReviewLine[]> {
  const rows = await db()`
    select c.id, c.place_id, c.action, c.changed_by, c.before, c.after,
           to_json(c.created_at)#>>'{}' as at,
           (c.created_at at time zone 'Asia/Kolkata')::date::text as day,
           coalesce(c.after->>'name', c.before->>'name', '(unnamed)') as place_name,
           exists (select 1 from place_changes u where u.undo_of = c.id) as undone,
           m.id as member_id, m.name as member_name
    from place_changes c
    left join lateral (
      select id, name from members where lower(email) = lower(c.changed_by) limit 1
    ) m on true
    where c.reviewed_at is null and c.action <> 'undo'
      and not (lower(c.changed_by) = any(${librarianEmails}::text[]))
    order by c.created_at`;
  return (rows as Row[]).map((r) => ({
    id: r.id as string,
    placeId: r.place_id as string,
    placeName: r.place_name as string,
    action: r.action as LogLine['action'],
    changedBy: r.changed_by as string,
    who: (r.member_name as string | null) ?? (r.changed_by as string),
    at: r.at as string,
    changes:
      r.action === 'add'
        ? describeAdded(r.after as Row | null)
        : describe(r.before as Row | null, r.after as Row | null),
    undone: Boolean(r.undone),
    day: r.day as string,
    memberId: (r.member_id as string | null) ?? null,
  }));
}

/** What a keeper entered for a new place, field by field. */
function describeAdded(after: Row | null): string[] {
  if (!after) return [];
  return Object.keys(FIELD_LABELS)
    .filter((key) => {
      const v = after[key];
      return !(v === null || v === undefined || v === '' || v === false || (Array.isArray(v) && v.length === 0));
    })
    .map((key) => `${FIELD_LABELS[key]}: ${show(after[key])}`);
}

/** "Fine": the librarian has looked at these changes. Returns how many were waiting. */
export async function reviewChanges(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const rows = await db()`
    update place_changes set reviewed_at = now()
    where id = any(${ids}::uuid[]) and reviewed_at is null
    returning id`;
  return rows.length;
}

/** Places by id, as the editors see them (for editors opened inside inbox cards). */
export async function placesByIds(ids: string[]): Promise<Map<string, EditablePlace>> {
  if (ids.length === 0) return new Map();
  const rows = await db().query(`select ${SELECT} from places where id = any($1::text[])`, [ids]);
  return new Map((rows as Row[]).map((row) => [row.id as string, toEditable(row)]));
}
