'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { PLACE_KINDS } from '@/lib/places-shared';
import { suggestPlace, type SuggestState } from './actions';

/** Same as PROBLEM_LABELS in lib/place-suggestions.ts (kept here so no server code reaches the browser). */
const PROBLEMS = [
  { value: 'closed', label: 'It’s closed' },
  { value: 'moved', label: 'It’s moved' },
  { value: 'wrong_link', label: 'A link is wrong' },
  { value: 'other', label: 'Something else' },
] as const;

type Props =
  | { mode: 'new'; regions: { slug: string; name: string }[]; region?: string }
  | { mode: 'fix'; place: { id: string; name: string; where: string } };

/**
 * The Book Map's suggestion form (C3): a new place, or "Something wrong?"
 * about one already on the map. No sign-in. The `website` field is a
 * honeypot: hidden from people, so only bots fill it in.
 */
export default function SuggestForm(props: Props) {
  const [state, formAction, pending] = useActionState<SuggestState, FormData>(suggestPlace, { status: 'idle' });

  if (state.status === 'sent') {
    return (
      <div className="suggest-thanks" role="status">
        <p className="prose prose-lg">Thanks! I&rsquo;ll check it and update the map.</p>
        <Link href="/map" className="btn btn-secondary">
          &larr; Back to the map
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="details-form suggest-form">
      <input type="hidden" name="mode" value={props.mode} />

      {props.mode === 'fix' ? (
        <>
          <input type="hidden" name="placeId" value={props.place.id} />
          <p className="suggest-about">
            About: <strong>{props.place.name}</strong>
            {props.place.where && <>, {props.place.where}</>}
          </p>
          <fieldset className="suggest-choices">
            <legend>What&rsquo;s wrong?</legend>
            {PROBLEMS.map((p, i) => (
              <label key={p.value}>
                <input type="radio" name="problem" value={p.value} defaultChecked={i === 0} />
                <span>{p.label}</span>
              </label>
            ))}
          </fieldset>
          <label>
            <span>A note (where it moved to, the right link…)</span>
            <textarea name="about" rows={3} maxLength={600} />
          </label>
        </>
      ) : (
        <>
          <label>
            <span>The place&rsquo;s name</span>
            <input name="placeName" required maxLength={120} autoComplete="off" />
          </label>
          <label>
            <span>Region</span>
            <select name="region" defaultValue={props.region ?? props.regions[0]?.slug} required>
              {props.regions.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Area (optional): the neighbourhood or town</span>
            <input name="area" maxLength={80} autoComplete="off" />
          </label>
          <label>
            <span>What kind of place? (optional)</span>
            <select name="placeKind" defaultValue="">
              <option value="">Not sure</option>
              {PLACE_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>A link (optional): its website, Instagram or Google Maps</span>
            <input name="link" type="text" inputMode="url" maxLength={300} autoComplete="off" />
          </label>
          <label>
            <span>What&rsquo;s good there? (optional)</span>
            <textarea name="about" rows={3} maxLength={600} />
          </label>
        </>
      )}

      <label>
        <span>Your name (optional; only I see it, so I know who to thank)</span>
        <input name="fromName" maxLength={60} autoComplete="name" />
      </label>

      {/* The honeypot: off-screen and skipped by keyboards and screen readers. */}
      <div className="suggest-trap" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.status === 'error' && (
        <p className="member-error" role="alert">
          {state.message}
        </p>
      )}

      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Sending…' : 'Send'}
        </button>
        <Link href="/map" className="btn btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
