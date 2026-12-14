'use client';

import { useContext, useState, useTransition, type ReactNode } from 'react';
import { reviewChangesAction } from '@/app/map/edit-actions';
import { InboxContext } from './InboxShell';

/**
 * A keeper's waiting map changes on one card (Map keepers K4), each with a
 * tick box, ticked to start. Fine marks the ticked ones looked at; any
 * left unticked stay on the card for later. With every line ticked, the
 * card is stamped and the inbox moves on; otherwise the card stays, with
 * only what's left.
 *
 * The lines themselves (what changed, Edit, Undo or Delete) are drawn on
 * the server and passed in as `content`.
 */
export default function MapCheckList({ lines }: { lines: { id: string; label: string; content: ReactNode }[] }) {
  const { done } = useContext(InboxContext);
  // The unticked ones, so lines that arrive later start ticked.
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(() => new Set());
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const ticked = lines.filter((line) => !unticked.has(line.id));
  const all = ticked.length === lines.length;

  const tick = (id: string, on: boolean) =>
    setUnticked((now) => {
      const next = new Set(now);
      if (on) next.delete(id);
      else next.add(id);
      return next;
    });

  function fine() {
    if (ticked.length === 0) return;
    const form = new FormData();
    for (const line of ticked) form.append('changeId', line.id);
    setError(null);
    setNote(null);
    startTransition(async () => {
      try {
        const result = await reviewChangesAction({}, form);
        if (result.error) setError(result.error);
        else if (all) done('Looked at', true);
        else {
          // The unticked ones stay unticked, so a second Fine can't take them by mistake.
          setNote(`${ticked.length} looked at. The rest wait here.`);
        }
      } catch {
        setError('That didn’t work. Reload the desk and try again.');
      }
    });
  }

  return (
    <>
      <p className="map-check-select">
        <span>
          {ticked.length} of {lines.length} ticked
        </span>
        <button type="button" className="text-button" onClick={() => setUnticked(new Set())} disabled={all}>
          Select all
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => setUnticked(new Set(lines.map((line) => line.id)))}
          disabled={ticked.length === 0}
        >
          Select none
        </button>
      </p>
      <ul className="map-log map-check-list">
        {lines.map((line) => (
          <li key={line.id}>
            <input
              type="checkbox"
              checked={!unticked.has(line.id)}
              onChange={(event) => tick(line.id, event.target.checked)}
              aria-label={`Looked at: ${line.label}`}
            />
            <div>{line.content}</div>
          </li>
        ))}
      </ul>
      <div className="inbox-card-actions">
        <span className="inbox-button">
          <button
            type="button"
            className="btn btn-primary"
            onClick={fine}
            disabled={pending || ticked.length === 0}
            data-shortcut="a"
          >
            {pending ? 'Saving…' : all ? 'Fine' : `Fine (${ticked.length})`}
          </button>
          {error && (
            <span className="member-error" role="alert">
              {error}
            </span>
          )}
          {note && !error && (
            <span className="member-hint" role="status">
              {note}
            </span>
          )}
        </span>
      </div>
    </>
  );
}
