import Form from 'next/form';
import Link from 'next/link';
import MapEditRow from '@/components/MapEditRow';
import PlaceEditor from '@/components/PlaceEditor';
import DeskForm from '@/app/desk/DeskForm';
import { closeForKeeperAction } from '@/app/map/edit-actions';
import {
  MAP_LOG_CAP,
  MAP_LOG_OLDEST,
  MAP_LOG_RECENT,
  mapLog,
  olderMapChanges,
  placesForEditing,
  type LogLine,
} from '@/lib/place-edits';
import { LIBRARY_EMAIL } from '@/lib/site';
import { getRegions } from '@/lib/places';
import { PROBLEM_LABELS, suggestionPrefill, suggestionsForKeepers, waitingSuggestions } from '@/lib/place-suggestions';

const ACTION_LABEL: Record<LogLine['action'], string> = {
  add: 'Added',
  edit: 'Edited',
  status: 'Status',
  checked: 'Checked',
  delete: 'Deleted',
  undo: 'Undid a change',
};

const when = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
});

/** At most this many search results at once. */
const MAX_RESULTS = 40;

/**
 * The Map tab on /account (Map keepers K3, reworked in K5; /keep comes
 * here): the one place to work on The Book Map, for keepers and the
 * librarian alike.
 *
 * - "To look at": what visitors sent (reports and suggested places). Keepers
 *   never see who sent them; the librarian does.
 * - "Find a place": a search (name or area) with a region filter, showing
 *   only the matches, so it works the same at 47 places or 500. Nothing
 *   is listed until you search.
 * - "Add a place", and your own recent changes: the last 30 days, or the
 *   last six months with "Show older changes" (mine=older); nothing older
 *   on the site (MAP_LOG_OLDEST), but the librarian can email a copy.
 *
 * The librarian also gets their own fields (note, pick, pin), Delete, and a
 * warning for places whose region is gone from Studio. The desk keeps only
 * the oversight: the map log with Undo, and the keepers. Every save is
 * checked against the access list again on the server.
 */
export default async function MapTab({
  email,
  isLibrarian,
  q,
  region,
  older,
}: {
  email: string;
  isLibrarian: boolean;
  q: string;
  region: string;
  /** Show the last six months of their changes, not just the last 30 days. */
  older: boolean;
}) {
  const [places, regions, mine, olderCount, suggestions] = await Promise.all([
    placesForEditing(),
    getRegions(),
    mapLog({ by: email, within: older ? MAP_LOG_OLDEST : MAP_LOG_RECENT, limit: MAP_LOG_CAP }),
    older ? Promise.resolve(0) : olderMapChanges({ by: email }),
    isLibrarian ? waitingSuggestions() : suggestionsForKeepers(),
  ]);
  const byId = new Map(places.map((p) => [p.id, p]));
  const regionName = new Map(regions.map((r) => [r.slug, r.name]));
  // Each region's areas already on the map, for the editor's Area dropdown:
  // one spelling per area (the first, A–Z), so "Kothrud" and "kothrud" don't both show.
  const areasOf = (slug: string) => {
    const seen = new Map<string, string>();
    for (const p of places) {
      const area = p.region === slug ? p.area?.trim() : '';
      if (area && !seen.has(area.toLowerCase())) seen.set(area.toLowerCase(), area);
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
  };
  const regionOptions = regions.map((r) => ({ slug: r.slug, name: r.name, areas: areasOf(r.slug) }));
  const orphans = isLibrarian ? places.filter((p) => !regionName.has(p.region)) : [];

  // "Show older changes" and back, keeping whatever was searched.
  const mineHref = (showOlder: boolean) => {
    const params = new URLSearchParams({ tab: 'map' });
    if (q) params.set('q', q);
    if (region) params.set('region', region);
    if (showOlder) params.set('mine', 'older');
    return `/account?${params}#your-changes`;
  };

  const needle = q.trim().toLowerCase();
  const searching = Boolean(needle || region);
  const matches = searching
    ? places.filter(
        (p) =>
          // Keepers only see places on the map; the librarian sees the stranded ones too.
          (isLibrarian || regionName.has(p.region)) &&
          (!region || p.region === region) &&
          (!needle || p.name.toLowerCase().includes(needle) || p.area.toLowerCase().includes(needle)),
      )
    : [];

  return (
    <section className="account-section" aria-labelledby="account-map">
      <h2 id="account-map" className="account-heading">
        The Book Map
      </h2>
      <p className="account-fine-print">
        Thank you for keeping it live. Find a place to update it, or add one. If you&rsquo;ve been there lately, tick
        &ldquo;I&rsquo;ve checked this place recently&rdquo;. Your changes go live at once.
        {isLibrarian && (
          <>
            {' '}
            The map log and the keepers are on <Link href="/desk/map">the desk</Link>.
          </>
        )}
      </p>

      {orphans.length > 0 && (
        <p className="desk-warning" role="note">
          {orphans.length === 1 ? 'One place points' : `${orphans.length} places point`} at a region that&rsquo;s gone
          from Studio: {orphans.map((p) => p.name).join(', ')}. They&rsquo;re off the public map until you edit each one
          and pick a region.
        </p>
      )}

      {/* What visitors sent: reports and suggested places. */}
      {suggestions.length > 0 && (
        <section className="map-tab-inbox" aria-labelledby="map-tab-inbox">
          <h3 id="map-tab-inbox" className="account-heading">
            To look at <span className="account-tab-count">{suggestions.length}</span>
          </h3>
          <ul className="map-log">
            {suggestions.map((sg) => {
              const place = sg.place_id ? byId.get(sg.place_id) : undefined;
              const ids = <input type="hidden" name="suggestionId" value={sg.id} />;
              return (
                <li key={sg.id}>
                  <div className="map-log-head">
                    <strong>{sg.place_name}</strong>
                    <span className="account-meta">
                      {sg.kind === 'fix'
                        ? `Something wrong: ${sg.problem ? PROBLEM_LABELS[sg.problem].toLowerCase() : 'see the note'}`
                        : `Suggested for ${sg.region ?? 'the map'}`}
                      {sg.from_name && <> · from {sg.from_name}</>}
                    </span>
                  </div>
                  {sg.about && <p className="account-note">&ldquo;{sg.about}&rdquo;</p>}
                  {sg.kind === 'fix' ? (
                    <>
                      {place ? (
                        <details className="inbox-more">
                          <summary className="btn btn-secondary">Edit this place</summary>
                          <PlaceEditor place={place} regions={regionOptions} canCurate={isLibrarian} />
                        </details>
                      ) : (
                        <p className="account-fine-print">This place isn&rsquo;t on the map any more.</p>
                      )}
                      <div className="btn-row">
                        <DeskForm action={closeForKeeperAction} submit="Fixed" busy="Saving…">
                          {ids}
                          <input type="hidden" name="outcome" value="done" />
                        </DeskForm>
                        <DeskForm
                          action={closeForKeeperAction}
                          submit="No change needed"
                          busy="Saving…"
                          variant="secondary"
                        >
                          {ids}
                          <input type="hidden" name="outcome" value="dismissed" />
                        </DeskForm>
                      </div>
                    </>
                  ) : (
                    <>
                      <details className="inbox-more">
                        <summary className="btn btn-primary">Add to the map</summary>
                        <p className="account-fine-print">
                          Check it and fix anything rough, then add it. It goes live when you do.
                        </p>
                        <PlaceEditor
                          prefill={suggestionPrefill(sg, regionOptions)}
                          suggestionId={sg.id}
                          regions={regionOptions}
                          canCurate={isLibrarian}
                        />
                      </details>
                      <div className="btn-row">
                        <DeskForm action={closeForKeeperAction} submit="Don’t add" busy="Saving…" variant="secondary">
                          {ids}
                        </DeskForm>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <h3 className="account-heading map-tab-find">Find a place</h3>
      {/* In-page navigation that keeps the scroll position, so the results
          show under the search box instead of the page jumping to the top
          (like the account's tab links). */}
      <Form className="desk-search map-tab-search" role="search" action="/account" scroll={false}>
        <input type="hidden" name="tab" value="map" />
        <label>
          <span className="visually-hidden">Name or area</span>
          <input type="search" name="q" defaultValue={q} placeholder="Name or area" />
        </label>
        <label>
          <span className="visually-hidden">Region</span>
          <select name="region" defaultValue={region}>
            <option value="">All regions</option>
            {regions.map((r) => (
              <option key={r.slug} value={r.slug}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-secondary">
          Find
        </button>
      </Form>

      {searching &&
        (matches.length === 0 ? (
          <p className="account-empty">No place matches. Try fewer letters, or add it below.</p>
        ) : (
          <>
            <ul className="map-edit-list">
              {matches.slice(0, MAX_RESULTS).map((place) => (
                <MapEditRow
                  key={`${place.id}-${place.updatedAt}`}
                  place={place}
                  regionName={regionName.get(place.region) ?? null}
                  regions={regionOptions}
                  canCurate={isLibrarian}
                  canDelete={isLibrarian}
                />
              ))}
            </ul>
            {matches.length > MAX_RESULTS && (
              <p className="account-fine-print">
                Showing {MAX_RESULTS} of {matches.length}. Search more closely to find the rest.
              </p>
            )}
          </>
        ))}

      <details className="desk-add map-tab-add">
        <summary className="btn btn-secondary">Add a place</summary>
        <PlaceEditor regions={regionOptions} canCurate={isLibrarian} />
      </details>

      <h3 id="your-changes" className="account-heading map-tab-mine">
        Your recent changes
      </h3>
      {mine.length === 0 ? (
        <p className="account-empty">
          {older || olderCount > 0 ? `None in the last ${older ? '6 months' : '30 days'}.` : 'None yet.'}
        </p>
      ) : (
        <ul className="map-log">
          {mine.map((line) => (
            <li key={line.id} className={line.undone ? 'is-undone' : undefined}>
              <div className="map-log-head">
                <span className="account-meta">{when.format(new Date(line.at))}</span>
                <span>
                  {ACTION_LABEL[line.action]} <em>{line.placeName}</em>
                </span>
                {line.undone && <span className="inbox-tag">Undone</span>}
              </div>
              {line.changes.length > 0 && (
                <ul className="map-log-changes">
                  {line.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      {mine.length >= MAP_LOG_CAP && <p className="account-fine-print">Showing your latest {MAP_LOG_CAP}.</p>}
      {older ? (
        <>
          <Link href={mineHref(false)} className="account-more-link" scroll={false}>
            Only the last 30 days
          </Link>
          <p className="account-fine-print">
            Changes older than 6 months aren&rsquo;t shown here.{' '}
            <a href={`mailto:${LIBRARY_EMAIL}?subject=${encodeURIComponent('My Book Map changes')}`}>
              Email the librarian
            </a>{' '}
            for a full copy.
          </p>
        </>
      ) : (
        olderCount > 0 && (
          <Link href={mineHref(true)} className="account-more-link" scroll={false}>
            Show older changes ({olderCount})
          </Link>
        )
      )}
    </section>
  );
}
