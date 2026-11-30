'use server';

import { headers } from 'next/headers';
import { isDatabaseConfigured } from '@/lib/db';
import { getAllPlaces, getRegions, PLACE_KINDS, type PlaceKind } from '@/lib/places';
import { PROBLEM_LABELS, saveSuggestion, senderHash, type Problem } from '@/lib/place-suggestions';

export type SuggestState =
  | { status: 'idle' }
  | { status: 'sent' }
  | { status: 'error'; message: string };

/** Trimmed, capped text, or undefined when empty. */
function field(form: FormData, name: string, max: number): string | undefined {
  const value = form.get(name);
  if (typeof value !== 'string') return undefined;
  const text = value.replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, max) : undefined;
}

/** A web address, with https:// added if left off; undefined if it isn't one. */
function webLink(raw: string | undefined): string | undefined | false {
  if (!raw) return undefined;
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    return url.hostname.includes('.') ? url.toString() : false;
  } catch {
    return false;
  }
}

/** The sender's connection, as Vercel reports it. */
async function senderAddress(): Promise<string> {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}

/**
 * "Suggest a place" and "Something wrong?" (The Book Map, C3). Anyone can
 * send one. A filled honeypot (`website`, hidden from people) gets a
 * normal "thanks" and is dropped.
 */
export async function suggestPlace(_previous: SuggestState, form: FormData): Promise<SuggestState> {
  if (field(form, 'website', 200)) return { status: 'sent' };

  if (!isDatabaseConfigured) {
    return { status: 'error', message: 'Couldn’t send that just now. Please try again later.' };
  }

  const fromName = field(form, 'fromName', 60);
  const about = field(form, 'about', 600);
  const mode = form.get('mode') === 'fix' ? 'fix' : 'new';

  try {
    const sender = senderHash(await senderAddress());
    let result: 'saved' | 'limited';

    if (mode === 'fix') {
      const placeId = field(form, 'placeId', 100);
      const place = placeId ? (await getAllPlaces()).find((p) => p.id === placeId) : undefined;
      if (!place) return { status: 'error', message: 'That place isn’t on the map any more.' };
      const problem = field(form, 'problem', 20) as Problem | undefined;
      if (!problem || !(problem in PROBLEM_LABELS)) {
        return { status: 'error', message: 'Pick what’s wrong.' };
      }
      if (problem === 'other' && !about) {
        return { status: 'error', message: 'Tell me what’s wrong in the note.' };
      }
      result = await saveSuggestion(
        { kind: 'fix', placeId: place.id, placeName: place.name, region: place.region?.name, problem, about, fromName },
        sender
      );
    } else {
      const placeName = field(form, 'placeName', 120);
      if (!placeName) return { status: 'error', message: 'Add the place’s name.' };
      const regionSlug = field(form, 'region', 40);
      const region = (await getRegions()).find((r) => r.slug === regionSlug);
      if (!region) return { status: 'error', message: 'Pick a region.' };
      const kindValue = field(form, 'placeKind', 20);
      const placeKind = PLACE_KINDS.find((k) => k.value === kindValue)?.value as PlaceKind | undefined;
      const link = webLink(field(form, 'link', 300));
      if (link === false) return { status: 'error', message: 'That link doesn’t look like a web address.' };
      result = await saveSuggestion(
        {
          kind: 'new',
          placeName,
          region: region.name,
          area: field(form, 'area', 80),
          placeKind,
          link,
          about,
          fromName,
        },
        sender
      );
    }

    if (result === 'limited') {
      return { status: 'error', message: 'That’s plenty for today, thank you. Try again tomorrow.' };
    }
    return { status: 'sent' };
  } catch (err) {
    console.error('Place suggestion failed:', err);
    return { status: 'error', message: 'Couldn’t send that just now. Please try again later.' };
  }
}
