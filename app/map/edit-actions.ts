'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { allowed, currentActor, NotAllowed, requireAccess, type Action, type Actor } from '@/lib/access';
import { memberContact } from '@/lib/desk-members';
import {
  addPlace,
  cleanFields,
  deletePlace,
  rawPlace,
  reviewChanges,
  undoAllSince,
  undoChange,
  updatePlace,
} from '@/lib/place-edits';
import { closeSuggestion, suggestionKind } from '@/lib/place-suggestions';
import { getRegions, PLACES_TAG } from '@/lib/places';
import { isIsoDate, isUuid } from '@/lib/validate';

/**
 * Editing The Book Map (Map keepers K3): the desk's Map page and the
 * keepers' Map tab both use these. A server action can be called by anyone
 * who finds it, so each one starts with requireAccess() for its own action
 * (lib/access.ts); a keeper can't touch the librarian's fields even by
 * sending them (lib/place-edits.ts keeps them as they were).
 *
 * The answer matches the desk's forms: an error to show, or a short note.
 */
export type EditState = { error?: string; message?: string };

/** The actor, or the "Not allowed" answer. */
async function guard(action: Action): Promise<Actor | EditState> {
  try {
    return await requireAccess(action);
  } catch (error) {
    if (error instanceof NotAllowed) return { error: 'Not allowed.' };
    throw error;
  }
}

const isActor = (value: Actor | EditState): value is Actor => 'role' in value;

/** The public map and both editors show the change at once. */
function refresh(): void {
  revalidateTag(PLACES_TAG, { expire: 0 });
  revalidatePath('/desk');
  revalidatePath('/desk/map');
  revalidatePath('/account');
}

function idOf(form: FormData, name: string): string {
  const id = String(form.get(name) ?? '');
  if (!isUuid(id)) throw new Error(`Missing ${name}.`);
  return id;
}

/** The editor's fields, as lib/place-edits.ts's cleanFields expects them. */
function formFields(form: FormData): Record<string, unknown> {
  const get = (name: string) => form.get(name);
  return {
    name: get('name'),
    kind: get('kind'),
    region: get('region'),
    area: get('area'),
    online: get('online') === 'on',
    maps_url: get('maps_url'),
    link: get('link'),
    instagram: get('instagram'),
    note: get('note'),
    status: get('status'),
    moved_to: get('moved_to'),
    languages: form.getAll('languages'),
    stock: get('stock'),
    good_for: get('good_for'),
    club_style: get('club_style'),
    pick: get('pick') === 'on',
    my_club: get('my_club') === 'on',
    recently_checked: get('recently_checked') === 'on',
  };
}

/** Save the editor: a new place when there's no placeId, otherwise an edit. */
export async function savePlaceAction(_previous: EditState, form: FormData): Promise<EditState> {
  const placeId = String(form.get('placeId') ?? '');
  const actor = await guard(placeId ? 'map.edit' : 'map.add');
  if (!isActor(actor)) return actor;

  const regions = (await getRegions()).map((r) => r.slug);
  const current = placeId ? await rawPlace(idOf(form, 'placeId')) : null;
  if (placeId && !current) return { error: 'That place isn’t on the map any more.' };

  const cleaned = cleanFields(formFields(form), regions, current);
  if (!cleaned.ok) return { error: cleaned.error };

  // Adding a visitor's suggestion (Map keepers K4): keepers and the
  // librarian may; it closes the suggestion as done once the place is in.
  const suggestionId = placeId ? '' : String(form.get('suggestionId') ?? '');
  if (suggestionId) {
    const reviewer = await guard('map.suggestions');
    if (!isActor(reviewer)) return reviewer;
  }

  const result = placeId
    ? await updatePlace(actor, placeId, String(form.get('updatedAt') ?? ''), cleaned.fields, 'edit')
    : await addPlace(actor, cleaned.fields);
  if (!result.ok) return { error: result.error };
  if (suggestionId) await closeSuggestion(idOf(form, 'suggestionId'), 'done', actor.email ?? 'unknown');
  refresh();
  return { message: placeId ? 'Saved' : 'Added' };
}

/** Delete a place (the librarian only); Undo in the log brings it back. */
export async function deletePlaceAction(_previous: EditState, form: FormData): Promise<EditState> {
  const actor = await guard('map.delete');
  if (!isActor(actor)) return actor;
  const result = await deletePlace(actor, idOf(form, 'placeId'), String(form.get('updatedAt') ?? ''));
  if (!result.ok) return { error: result.error };
  refresh();
  return { message: 'Deleted' };
}

/** Undo one line of the map log (the librarian only). */
export async function undoChangeAction(_previous: EditState, form: FormData): Promise<EditState> {
  const actor = await guard('map.log');
  if (!isActor(actor)) return actor;
  const result = await undoChange(actor, idOf(form, 'changeId'));
  if (!result.ok) return { error: result.error };
  refresh();
  return { message: 'Undone' };
}

/**
 * "Undo all their changes since…" on a member file (the librarian only):
 * everything that person changed on the map since the date, newest first.
 */
export async function undoAllSinceAction(_previous: EditState, form: FormData): Promise<EditState> {
  const actor = await guard('map.log');
  if (!isActor(actor)) return actor;
  const member = await memberContact(idOf(form, 'memberId'));
  if (!member) return { error: 'No such member.' };
  const since = String(form.get('since') ?? '');
  if (!isIsoDate(since)) return { error: 'Pick a date.' };

  const { undone, refused } = await undoAllSince(actor, member.email, since);
  if (undone === 0 && refused === 0) return { message: 'Nothing to undo since then.' };
  refresh();
  const done = `Undid ${undone} ${undone === 1 ? 'change' : 'changes'}.`;
  return refused > 0
    ? {
        message: `${done} ${refused} couldn’t be undone: someone changed those places since. See the map log.`,
      }
    : { message: done };
}

/** "Fine" on a check card: the librarian has looked at these keeper changes. */
export async function reviewChangesAction(_previous: EditState, form: FormData): Promise<EditState> {
  const actor = await guard('map.log');
  if (!isActor(actor)) return actor;
  const ids = form.getAll('changeId').map(String).filter(isUuid).slice(0, 200);
  await reviewChanges(ids);
  revalidatePath('/desk');
  return { message: 'Looked at' };
}

/**
 * Delete a place a keeper added, from its check card (the librarian only):
 * deletes it (Undo in the log brings it back) and marks the card looked at.
 */
export async function deleteAddedPlaceAction(_previous: EditState, form: FormData): Promise<EditState> {
  const actor = await guard('map.delete');
  if (!isActor(actor)) return actor;
  const result = await deletePlace(actor, idOf(form, 'placeId'), String(form.get('updatedAt') ?? ''));
  if (!result.ok) return { error: result.error };
  await reviewChanges([idOf(form, 'changeId')]);
  refresh();
  return { message: 'Deleted' };
}

/**
 * Keepers close a suggestion from their Map tab (Map keepers K4): a
 * "Something wrong?" report as Fixed (done) or No change needed
 * (dismissed), or a visitor's new place as Don't add (dismissed). Records
 * who closed it.
 */
export async function closeForKeeperAction(_previous: EditState, form: FormData): Promise<EditState> {
  const id = idOf(form, 'suggestionId');
  // Who's asking first, so a stranger never gets as far as a database read;
  // then, once the kind is known, the rule for that kind.
  const actor = await currentActor();
  if (!allowed(actor.role, 'map.reports') && !allowed(actor.role, 'map.suggestions')) return { error: 'Not allowed.' };
  const kind = await suggestionKind(id);
  if (!kind) return { error: 'Already handled.' };
  if (!allowed(actor.role, kind === 'fix' ? 'map.reports' : 'map.suggestions')) return { error: 'Not allowed.' };
  const outcome = kind === 'fix' && form.get('outcome') === 'done' ? 'done' : 'dismissed';
  if (!(await closeSuggestion(id, outcome, actor.email ?? 'unknown'))) return { error: 'Already handled.' };
  refresh();
  return { message: outcome === 'done' ? 'Fixed' : 'Closed' };
}
