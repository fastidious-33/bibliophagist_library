import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { librarian } from '@/lib/desk';
import { keepersList, mapLog, type LogLine } from '@/lib/place-edits';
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

/**
 * The desk's Map review (Map keepers K3; review only since K5): the full
 * map log, newest first, with Undo on any line, and who the keepers are.
 * The map itself is kept from the Map tab on /account, by the keepers and
 * by the librarian, who has their own fields and Delete there.
 */
export default async function DeskMapPage() {
  const me = await librarian();
  if (!me) notFound();

  const [log, keepers] = await Promise.all([mapLog({ limit: 120 }), keepersList()]);

  return (
    <section className="section section--flush desk">
      <DeskHeader title="Map review" />
      <p className="desk-empty">
        Every change to The Book Map, newest first, with Undo. To change a place yourself, use the{' '}
        <Link href="/account?tab=map">Map tab on your account</Link>.
      </p>

      <section className="desk-queue" aria-labelledby="map-log">
        <h2 id="map-log" className="subhead">
          Map log
        </h2>
        {log.length === 0 ? (
          <p className="desk-empty">No changes yet.</p>
        ) : (
          <ul className="map-log">
            {log.map((line) => (
              <li key={line.id} className={line.undone ? 'is-undone' : undefined}>
                <div className="map-log-head">
                  <span className="desk-meta">{when.format(new Date(line.at))}</span>
                  <strong>{line.changedBy === me.email ? 'You' : line.who}</strong>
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
            ))}
          </ul>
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
