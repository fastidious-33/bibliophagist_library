import { db } from '@/lib/db';

/**
 * Wishlists: books a member has saved for later, from the book's page,
 * whether it's on the shelf or not. Approved, active and paused members
 * keep one, up to MAX_WISHLIST books. Private: the librarian only sees how
 * many wishlists a book is on (wishlistCounts). Requesting a book or
 * joining its waitlist takes it off (app/account/actions.ts). Server code
 * only; callers have already found the signed-in member. Table in
 * db/schema.sql.
 */

export const MAX_WISHLIST = 50;

export interface WishlistBook {
  book_id: string;
  book_title: string;
  created_at: string;
}

/** A member's wishlist, most recently added first. A query (not yet run), for a transaction. */
export function wishlistQuery(memberId: string) {
  return db()`
    select book_id, book_title, created_at
    from wishlist
    where member_id = ${memberId}
    order by created_at desc`;
}

/**
 * Save a book. The cap check and the insert are one statement, so two
 * quick taps can't both slip under it.
 * - `added`: on the list (or it already was);
 * - `full`: they have MAX_WISHLIST books saved already.
 */
export async function addToWishlist(memberId: string, book: { id: string; title: string }): Promise<'added' | 'full'> {
  const sql = db();
  const rows = await sql`
    insert into wishlist (member_id, book_id, book_title)
    select ${memberId}::uuid, ${book.id}::text, ${book.title}::text
    where (select count(*) from wishlist where member_id = ${memberId}::uuid) < ${MAX_WISHLIST}
    on conflict (member_id, book_id) do nothing
    returning id`;
  if (rows.length > 0) return 'added';

  const mine = await sql`
    select 1 from wishlist where member_id = ${memberId} and book_id = ${book.id} limit 1`;
  return mine.length > 0 ? 'added' : 'full';
}

/** Take a book off the list (also when it's requested or waitlisted). Always allowed. */
export async function removeFromWishlist(memberId: string, bookId: string): Promise<void> {
  await db()`delete from wishlist where member_id = ${memberId} and book_id = ${bookId}`;
}

/** Of these books, which are on this member's list, and how many they have saved in all. */
export async function wishlistFor(memberId: string, bookIds: string[]): Promise<{ saved: string[]; count: number }> {
  const [row] = await db()`
    select coalesce(array_agg(book_id) filter (where book_id = any(${bookIds}::text[])), '{}') as saved,
           count(*)::int as count
    from wishlist
    where member_id = ${memberId}`;
  return { saved: (row?.saved as string[] | undefined) ?? [], count: (row?.count as number | undefined) ?? 0 };
}

/** For the librarian: how many wishlists each of these books is on (books on none are left out). */
export async function wishlistCounts(bookIds: string[]): Promise<Record<string, number>> {
  if (bookIds.length === 0) return {};
  const rows = await db()`
    select book_id, count(*)::int as n
    from wishlist
    where book_id = any(${bookIds}::text[])
    group by book_id`;
  return Object.fromEntries(rows.map((r) => [r.book_id as string, r.n as number]));
}
