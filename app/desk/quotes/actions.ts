'use server';

import { librarian } from '@/lib/desk';
import {
  loose,
  quoteId,
  readStore,
  statusOf,
  tidy,
  writeAdded,
  writeDecisions,
  type Decision,
} from '@/lib/quotes/review';
import type { DeskResult } from '../DeskForm';

/**
 * The quote review page's saves (/desk/quotes; PLAN.md "The literary
 * clock", group 4). They write files in the repo, so they run only under
 * `npm run dev` and only for the librarian; on the live site (where the
 * files can't be written anyway) every one refuses.
 */
async function allowed(): Promise<boolean> {
  if (process.env.NODE_ENV !== 'development') return false;
  return (await librarian()) !== null;
}

const NOT_ALLOWED = 'Quote review works only on your computer (npm run dev), signed in as the librarian.';

/** Verify or hide one quote; null undoes it (back to how it started). */
export async function decideQuote(id: string, decision: Decision | null): Promise<{ error?: string }> {
  if (!(await allowed())) return { error: NOT_ALLOWED };
  const { quotes, added, decisions } = await readStore();
  if (!quotes.some((q) => q.id === id) && !added.some((q) => q.id === id)) return { error: 'No quote with that id.' };
  if (decision) decisions[id] = decision;
  else delete decisions[id];
  await writeDecisions(decisions);
  return {};
}

/**
 * Verify every quote still new (not hidden, not decided) that matches: an
 * hour ("all" for every hour), or one author in every hour. Answers the
 * ids it verified.
 */
export async function verifyMany(
  match: { hour: string } | { author: string },
): Promise<{ error?: string; ids?: string[] }> {
  if (!(await allowed())) return { error: NOT_ALLOWED };
  const { quotes, decisions } = await readStore();
  const ids = quotes
    .filter((q) =>
      'author' in match ? q.author === match.author : match.hour === 'all' || q.time.startsWith(`${match.hour}:`),
    )
    .filter((q) => statusOf(q, decisions) === 'new')
    .map((q) => q.id);
  for (const id of ids) decisions[id] = 'verified';
  if (ids.length) await writeDecisions(decisions);
  return { ids };
}

/** Add a quote of the librarian's own (it starts verified). */
export async function addQuote(_previous: DeskResult, form: FormData): Promise<DeskResult> {
  if (!(await allowed())) return { error: NOT_ALLOWED };
  const field = (name: string) => tidy(String(form.get(name) ?? ''));
  const time = field('time');
  const phrase = field('phrase');
  const text = field('text');
  const title = field('title');
  const author = field('author');
  const book = field('book');

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: 'The time should be HH:MM, from 00:00 to 23:59.' };
  if (!phrase || !text || !title || !author)
    return { error: 'Fill in the phrase, the quote, the title and the author.' };
  if (!loose(text).includes(loose(phrase))) {
    return { error: 'The time phrase has to appear in the quote, word for word, so it can be highlighted.' };
  }
  if (book && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(book)) {
    return { error: 'The book should be its catalog slug (the end of its /catalog/… address), or left empty.' };
  }

  const id = quoteId(time, text);
  const { quotes, added } = await readStore();
  if (quotes.some((q) => q.id === id) || added.some((q) => q.id === id)) {
    return { error: 'That quote is already in the clock at that minute.' };
  }
  added.push({
    id,
    time,
    phrase,
    text,
    title,
    author,
    source: 'added',
    status: 'verified',
    ...(book ? { book } : {}),
  });
  added.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
  await writeAdded(added);
  return { message: `Added at ${time}. It shows on the clock in dev now, and on the live site after a deploy.` };
}
