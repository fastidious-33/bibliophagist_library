'use client';

import { useActionState, useId, useState } from 'react';
import { savePlaceAction, type EditState } from '@/app/map/edit-actions';
import {
  CLUB_STYLES,
  LANGUAGE_LABELS,
  PLACE_KINDS,
  type EditablePlace,
  type PlaceKind,
  type PlaceStatus,
} from '@/lib/places-shared';

/**
 * The Book Map's place editor (Map keepers K3), shared by the desk's Map
 * page and the keepers' Map tab. Edits `place`, or adds a new one without
 * it. Shows only what the role may change: the librarian's own fields (their
 * note, Librarian's pick, the "My club" pin) only with `canCurate`; the
 * server refuses them for anyone else anyway. Club-only and shop-only
 * fields follow the kind, as in Studio before.
 *
 * Area offers the chosen region's existing areas as a dropdown (a new one
 * can still be typed), so spellings stay the same. Languages is a dropdown
 * of checkboxes: a place can have more than one.
 */
export interface RegionOption {
  slug: string;
  name: string;
  /** The region's areas already on the map, A–Z: the Area field's dropdown. */
  areas?: string[];
}

export default function PlaceEditor({
  place,
  prefill,
  suggestionId,
  regions,
  canCurate,
  onCancel,
}: {
  place?: EditablePlace;
  /** A new place's starting values: a visitor's suggestion (Map keepers K4). */
  prefill?: Partial<EditablePlace>;
  /** The suggestion this new place comes from; closed as done once it's added. */
  suggestionId?: string;
  regions: RegionOption[];
  canCurate: boolean;
  onCancel?: () => void;
}) {
  // What the fields start with: the place being edited, or a suggestion's values.
  const v: Partial<EditablePlace> | undefined = place ?? prefill;
  // A fresh, empty form after each place added: the form is keyed on this.
  const [round, setRound] = useState(0);
  // Kept here so the Languages dropdown can show what's ticked while it's closed.
  const [languages, setLanguages] = useState<string[]>(v?.languages ?? []);
  const [state, formAction, pending] = useActionState<EditState, FormData>(async (previous, form) => {
    const result = await savePlaceAction(previous, form);
    if (!place && result.message === 'Added') {
      setRound((r) => r + 1);
      setLanguages(v?.languages ?? []);
    }
    return result;
  }, {});
  const [kind, setKind] = useState<PlaceKind>(v?.kind ?? 'bookstore');
  const [status, setStatus] = useState<PlaceStatus>(v?.status ?? 'active');
  const [online, setOnline] = useState(v?.online ?? false);
  // Kept here so the Area dropdown follows the region.
  const [regionSlug, setRegionSlug] = useState(v?.region || regions[0]?.slug || '');
  const areaListId = useId();

  const club = kind === 'club';
  const regionGone = place && !regions.some((r) => r.slug === place.region);
  const id = (name: string) => `${place?.id ?? 'new'}-${name}`;
  const areas = regions.find((r) => r.slug === regionSlug)?.areas ?? [];
  const languagesShown = languages.length
    ? Object.entries(LANGUAGE_LABELS)
        .filter(([value]) => languages.includes(value))
        .map(([, label]) => label)
        .join(', ')
    : 'None set';
  const toggleLanguage = (value: string, on: boolean) =>
    setLanguages((now) => (on ? [...now, value] : now.filter((l) => l !== value)));

  return (
    <form key={round} action={formAction} className="details-form place-editor">
      {place && (
        <>
          <input type="hidden" name="placeId" value={place.id} />
          <input type="hidden" name="updatedAt" value={place.updatedAt} />
        </>
      )}
      {!place && suggestionId && <input type="hidden" name="suggestionId" value={suggestionId} />}

      {/* K5: checking is a quick tick, not a chore. It counts for six months. */}
      <label className="place-editor-check place-editor-checked">
        <input type="checkbox" name="recently_checked" defaultChecked={v?.recentlyChecked} />
        <span>I&rsquo;ve checked this place recently</span>
      </label>

      <div className="place-editor-grid">
        <label className="place-editor-wide">
          <span>Name</span>
          <input name="name" required maxLength={120} defaultValue={v?.name} autoComplete="off" />
        </label>
        <label>
          <span>Kind</span>
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as PlaceKind)}>
            {PLACE_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Region</span>
          <select name="region" value={regionSlug} onChange={(e) => setRegionSlug(e.target.value)} required>
            {regionGone && <option value={place.region}>{place.region} (gone from Studio)</option>}
            {regions.map((r) => (
              <option key={r.slug} value={r.slug}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        {club && (
          <label className="place-editor-check">
            <input type="checkbox" name="online" checked={online} onChange={(e) => setOnline(e.target.checked)} />
            <span>Meets online</span>
          </label>
        )}
        {!(club && online) && (
          <label>
            <span>Area (neighbourhood or town)</span>
            <input name="area" maxLength={80} defaultValue={v?.area} autoComplete="off" list={areaListId} />
            <datalist id={areaListId}>
              {areas.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </label>
        )}
      </div>

      <fieldset className="suggest-choices">
        <legend>Status</legend>
        {(['active', 'closed', 'moved'] as const).map((s) => (
          <label key={s}>
            <input type="radio" name="status" value={s} checked={status === s} onChange={() => setStatus(s)} />
            <span>{s === 'active' ? 'Active' : s === 'closed' ? 'Closed' : 'Moved'}</span>
          </label>
        ))}
      </fieldset>
      {status === 'moved' && (
        <label>
          <span>Now at (where it moved to)</span>
          <input name="moved_to" maxLength={200} defaultValue={v?.movedTo} autoComplete="off" />
        </label>
      )}

      <div className="place-editor-grid">
        <label>
          <span>Google Maps link</span>
          <input name="maps_url" inputMode="url" maxLength={400} defaultValue={v?.mapsUrl} autoComplete="off" />
        </label>
        <label>
          <span>{club ? 'Join link' : 'Website'}</span>
          <input name="link" inputMode="url" maxLength={400} defaultValue={v?.link} autoComplete="off" />
        </label>
        <label>
          <span>Instagram handle</span>
          <input name="instagram" maxLength={60} defaultValue={v?.instagram} autoComplete="off" />
        </label>
      </div>

      {club ? (
        <label>
          <span>Club style</span>
          <select name="club_style" defaultValue={v?.clubStyle ?? ''}>
            <option value="">Not set</option>
            {CLUB_STYLES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <div className="place-languages">
            <span className="place-languages-label" aria-hidden="true">
              Languages
            </span>
            <details>
              <summary>
                <span className="visually-hidden">Languages: </span>
                {languagesShown}
              </summary>
              {/* Ticked boxes are sent even while the dropdown is closed. */}
              <fieldset className="suggest-choices">
                <legend className="visually-hidden">Languages</legend>
                {Object.entries(LANGUAGE_LABELS).map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="checkbox"
                      name="languages"
                      value={value}
                      checked={languages.includes(value)}
                      onChange={(e) => toggleLanguage(value, e.target.checked)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </fieldset>
            </details>
          </div>
          <div className="place-editor-grid">
            <label>
              <span>New or used</span>
              <select name="stock" defaultValue={v?.stock ?? ''}>
                <option value="">Not set</option>
                <option value="new">New</option>
                <option value="used">Used</option>
                <option value="both">Both</option>
              </select>
            </label>
            <label>
              <span>Good for (one or two, with a comma)</span>
              <input name="good_for" maxLength={90} defaultValue={v?.goodFor?.join(', ')} autoComplete="off" />
            </label>
          </div>
        </>
      )}

      {canCurate && (
        <div className="place-editor-curate">
          <label>
            <span>Your note</span>
            <textarea name="note" rows={3} maxLength={600} defaultValue={v?.note} />
          </label>
          <label className="place-editor-check">
            <input type="checkbox" name="pick" defaultChecked={v?.pick} />
            <span>Librarian&rsquo;s pick</span>
          </label>
          {club && (
            <label className="place-editor-check">
              <input type="checkbox" name="my_club" defaultChecked={v?.myClub} />
              <span>My club (pinned with its stamp)</span>
            </label>
          )}
        </div>
      )}

      {state.error && (
        <p className="member-error" role="alert">
          {state.error}
        </p>
      )}
      {state.message && !state.error && (
        <p className="member-hint" role="status">
          {state.message === 'Added' ? 'Added to the map.' : 'Saved. It’s live on the map.'}
        </p>
      )}

      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={pending} id={id('save')}>
          {pending ? 'Saving…' : place ? 'Save' : 'Add to the map'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={pending}>
            {place ? 'Close' : 'Cancel'}
          </button>
        )}
      </div>
    </form>
  );
}
