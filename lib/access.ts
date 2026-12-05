import { getAuth, isAuthConfigured } from '@/lib/auth/server';
import { db, isDatabaseConfigured } from '@/lib/db';
import { isLibrarianEmail } from '@/lib/desk';

/**
 * Who may do what (PLAN.md "Map keepers", K2). Server code only.
 *
 *   1. WHO are you?   Neon Auth's login (one sign-in for everyone).
 *   2. WHAT are you?  currentActor(): librarian (email in LIBRARIAN_EMAILS),
 *                     keeper (a member ticked keeper, in good standing),
 *                     member (any other member in good standing), or
 *                     visitor (everyone else, pending and declined included).
 *   3. MAY you?       allowed() looks the action up in ACCESS, the one list.
 *                     Anything not in it is refused (deny by default).
 *
 * The role is worked out fresh on every call, from the database, never
 * kept in the login: ticking or removing "keeper", or a member being
 * declined, takes effect on their next click. Every map action starts with
 * requireAccess(). The librarian's powers come only from LIBRARIAN_EMAILS,
 * so nothing stored on the site can grant or take them away.
 */

export type Role = 'visitor' | 'member' | 'keeper' | 'librarian';

/** Statuses that count as "in good standing" for member and keeper. */
const GOOD_STANDING = ['approved', 'active', 'paused'];

/** Every guarded action, and the roles allowed it (PLAN.md's access list). */
export const ACCESS = {
  /** See the map; suggest a place or report "Something wrong?". */
  'map.view': ['visitor', 'member', 'keeper', 'librarian'],
  'map.suggest': ['visitor', 'member', 'keeper', 'librarian'],
  /** Borrow, the waitlist, /account. */
  account: ['member', 'keeper', 'librarian'],
  /** Volunteer to keep the map (from /account). */
  'keeper.volunteer': ['member'],
  /** Mark checked; Active / Closed / Moved; edit facts; add a place. */
  'map.check': ['keeper', 'librarian'],
  'map.status': ['keeper', 'librarian'],
  'map.edit': ['keeper', 'librarian'],
  'map.add': ['keeper', 'librarian'],
  /** Handle "Something wrong?" reports (keepers never see who sent them). */
  'map.reports': ['keeper', 'librarian'],
  /** Notes, Librarian's picks, the "My club" pin. */
  'map.curate': ['librarian'],
  'map.delete': ['librarian'],
  /** Visitors' "new place" suggestions. */
  'map.suggestions': ['keeper', 'librarian'],
  /** The full map log, and Undo. */
  'map.log': ['librarian'],
  /** Make someone a keeper, or remove them (on the member file). */
  'keeper.grant': ['librarian'],
  desk: ['librarian'],
} as const satisfies Record<string, readonly Role[]>;

export type Action = keyof typeof ACCESS;

export interface Actor {
  role: Role;
  /** The login's email; null when signed out. */
  email: string | null;
  /** Their member record, if they have one (the librarian may too). */
  memberId: string | null;
  name: string | null;
  /** Whether they've offered to keep the map and are waiting. */
  keeperAppliedAt: string | null;
}

const VISITOR: Actor = { role: 'visitor', email: null, memberId: null, name: null, keeperAppliedAt: null };

/**
 * Who's asking, and as what. Read fresh every time (one small query): a
 * change to someone's keeper tick or status applies on their next click.
 * A member record is matched by its linked login, or by the login's
 * confirmed email; nothing is linked or changed here.
 */
export async function currentActor(): Promise<Actor> {
  if (!isAuthConfigured) return VISITOR;
  const { data: session } = await getAuth().getSession();
  const user = session?.user;
  if (!user) return VISITOR;

  let record:
    | { id: string; name: string; status: string; keeper: boolean; keeper_applied_at: string | null }
    | undefined;
  if (isDatabaseConfigured) {
    const rows = await db()`
      select id, name, status, keeper, keeper_applied_at::text as keeper_applied_at
      from members
      where login_id = ${user.id}
         or (${Boolean(user.emailVerified)} and lower(email) = lower(${user.email}) and status <> 'left')
      order by (login_id = ${user.id}) desc nulls last
      limit 1`;
    record = rows[0] as typeof record;
  }

  const base = {
    email: user.email,
    memberId: record?.id ?? null,
    name: record?.name ?? user.name ?? null,
    keeperAppliedAt: record?.keeper_applied_at ?? null,
  };
  if (user.emailVerified && isLibrarianEmail(user.email)) return { role: 'librarian', ...base };
  if (!record || !GOOD_STANDING.includes(record.status)) return { ...base, role: 'visitor' };
  return { ...base, role: record.keeper ? 'keeper' : 'member' };
}

/** Whether this role may do this action. */
export function allowed(role: Role, action: Action): boolean {
  return (ACCESS[action] as readonly Role[]).includes(role);
}

/** Thrown when someone tries an action their role doesn't have. */
export class NotAllowed extends Error {
  constructor() {
    super('Not allowed.');
    this.name = 'NotAllowed';
  }
}

/** The actor, if they may do this action; otherwise throws NotAllowed. */
export async function requireAccess(action: Action): Promise<Actor> {
  const actor = await currentActor();
  if (!allowed(actor.role, action)) throw new NotAllowed();
  return actor;
}
