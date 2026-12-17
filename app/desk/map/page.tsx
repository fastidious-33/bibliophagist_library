import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { librarian } from '@/lib/desk';
import {
  keepersList,
  MAP_LOG_CAP,
  MAP_LOG_OLDEST,
  MAP_LOG_RECENT,
  mapLog,
  olderMapChanges,
  type LogLine,
} from '@/lib/place-edits';
import DeskForm from '../DeskForm';
import DeskHeader from '../DeskHeader';
import { undoChangeAction } from '@/app/map/edit-actions';

export const metadata: Metadata = {
  title: 'Map review · The desk',
  robots: { index: false, follow: false },
};

// Live data, and who changed what: never cached.
export const dynamic = 'force-dynamic';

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

const dayOf = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** "Added 40 places": a run of one person's changes, folded to one line. */
function runLabel(action: LogLine['action'], n: number): string {
  switch (action) {
    case 'add':
      return `Added ${n} places`;
    case 'checked':
      return `Checked ${n} places`;
    case 'delete':
      return `Deleted ${n} places`;
    case 'edit':
      return `${n} edits`;
    case 'status':
      return `${n} status changes`;
    case 'undo':
      return `${n} undos`;
  }
}

/**
 * The log in runs: lines next to each other by the same person, of the
 * same kind, on the same day (India time) share a run. Only neighbours are
 * joined, so the log keeps its true order.
 */
function runsOf(log: LogLine[]): LogLine[][] {
  const runs: LogLine[][] = [];
  for (const line of log) {
    const run = runs.at(-1);
    const first = run?.[0];
    if (
      run &&
      first &&
      first.changedBy === line.changedBy &&
      first.action === line.action &&
      dayOf.format(new Date(first.at)) === dayOf.format(new Date(line.at))
    ) {
      run.push(line);
    } else {
      runs.push([line]);
    }
  }
  return runs;
}

/** One line of the log: when, who, what, before → after, and Undo. */
function LogRow({ line, me }: { line: LogLine; me: string }) {
  return (
    <li className={line.undone ? 'is-undone' : undefined}>
      <div className="map-log-head">
        <span className="desk-meta">{when.format(new Date(line.at))}</span>
        <strong>{line.changedBy === me ? 'You' : line.who}</strong>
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
      {!line.undone && line.action !== 'undo' && (
        <DeskForm action={undoChangeAction} submit="Undo" busy="Undoing…" variant="text">
          <input type="hidden" name="changeId" value={line.id} />
        </DeskForm>
      )}
    </li>
  );
}

/**
 * The desk's Map review (Map keepers K3; review only since K5): the map log,
 * newest first, with Undo on any line, and who the keepers are. The log
 * shows the last 30 days; "Show older changes" (?log=older) the last six
 * months; older changes are only in Neon (MAP_LOG_OLDEST). The map itself
 * is kept from the Map tab on /account, by the keepers and by the
 * librarian, who has their own fields and Delete there.
 */
export default async function DeskMapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await librarian();
  if (!me) notFound();

  const older = (await searchParams).log === 'older';
  const [log, olderCount, keepers] = await Promise.all([
    mapLog({ within: older ? MAP_LOG_OLDEST : MAP_LOG_RECENT, limit: MAP_LOG_CAP }),
    older ? Promise.resolve(0) : olderMapChanges(),
    keepersList(),
  ]);
  const period = older ? 'the last 6 months' : 'the last 30 days';

  return (
    <section className="section section--flush desk">
      <DeskHeader title="Map review" />
      <p className="desk-empty">
        Every change to The Book Map in {period}, newest first, with Undo. To change a place yourself, use the{' '}
        <Link href="/account?tab=map">Map tab on your account</Link>.
      </p>

      <section className="desk-queue" aria-labelledby="map-log">
        <h2 id="map-log" className="subhead">
          Map log
        </h2>
        {log.length === 0 ? (
          <p className="desk-empty">No changes in {period}.</p>
        ) : (
          <ul className="map-log">
            {runsOf(log).map((run) =>
              run.length === 1 ? (
                <LogRow key={run[0].id} line={run[0]} me={me.email} />
              ) : (
                // A run (e.g. a batch of new places) folds to one line; each
                // change inside keeps its own Undo.
                <li key={run[0].id} className="map-log-run">
                  <details className="map-fold">
                    <summary>
                      <span className="desk-meta">{dayOf.format(new Date(run[0].at))}</span>
                      <strong>{run[0].changedBy === me.email ? 'You' : run[0].who}</strong>
                      <span>{runLabel(run[0].action, run.length)}</span>
                    </summary>
                    <ul className="map-log map-fold-body">
                      {run.map((line) => (
                        <LogRow key={line.id} line={line} me={me.email} />
                      ))}
                    </ul>
                  </details>
                </li>
              ),
            )}
          </ul>
        )}
        {log.length >= MAP_LOG_CAP && <p className="desk-empty">Showing the latest {MAP_LOG_CAP}.</p>}
        {older ? (
          <>
            <Link href="/desk/map" className="account-more-link" scroll={false}>
              Only the last 30 days
            </Link>
            <p className="desk-empty">
              Older changes are kept in the database (Neon, <code>place_changes</code>).
            </p>
          </>
        ) : (
          olderCount > 0 && (
            <Link href="/desk/map?log=older" className="account-more-link" scroll={false}>
              Show older changes ({olderCount})
            </Link>
          )
        )}
      </section>

      <section className="desk-queue" aria-labelledby="map-keepers">
        <h2 id="map-keepers" className="subhead">
          Keepers
        </h2>
        {keepers.length === 0 ? (
          <p className="desk-empty">No keepers yet. Make someone a keeper on their member file.</p>
        ) : (
          <ul className="desk-list">
            {keepers.map((k) => (
              <li key={k.id}>
                <Link href={`/desk/members/${k.id}`} prefetch={false}>
                  {k.name}
                </Link>
                {k.since && (
                  <span className="desk-meta">
                    {' '}
                    · since{' '}
                    {new Date(k.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
