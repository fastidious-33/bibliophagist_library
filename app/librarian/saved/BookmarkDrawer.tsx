'use client';

import { useSyncExternalStore, type CSSProperties } from 'react';
import type { EntryGroup } from '@/lib/sanity/content';

/**
 * Saved reading's bookmarks as an open card drawer, seen from the front and
 * a little above: a tabbed divider card per topic standing in it, the tabs
 * staggered as real dividers are, and the drawer's front with its label and
 * brass pull. Below the drawer, the chosen topic's articles as index cards:
 * the headline over a red rule, the outlet and writer in small capitals,
 * the librarian's note where there is one.
 *
 * The tabs are plain links to each topic's anchor (its Studio "Anchor"), and
 * the CSS shows the topic the address names (:target), or the first one, so
 * old links like #environment open their topic and it all works without
 * JavaScript. JavaScript only keeps the chosen tab raised. Styles:
 * globals.css, "Saved reading".
 */

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function readHash(): string {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return '';
  }
}

export default function BookmarkDrawer({ topics }: { topics: EntryGroup[] }) {
  const hash = useSyncExternalStore(subscribe, readHash, () => '');
  const ids = topics.map((t, i) => t.id ?? `topic-${i + 1}`);
  const current = ids.includes(hash) ? hash : ids[0];

  return (
    <>
      <div className="drawer">
        <nav aria-label="Bookmark topics">
          <ol className="drawer-dividers">
            {topics.map((topic, i) => (
              <li
                key={ids[i]}
                className={`drawer-divider${ids[i] === current ? ' is-current' : ''}`}
                style={{ '--i': i, '--n': topics.length } as CSSProperties}
              >
                <a href={`#${ids[i]}`} aria-current={ids[i] === current ? 'true' : undefined} title={topic.heading}>
                  <span className="drawer-tab">
                    <span className="drawer-tab-name">{topic.heading}</span>
                    <span className="drawer-tab-count">{topic.entries.length}</span>
                  </span>
                  <span className="drawer-card" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="drawer-front" aria-hidden="true">
          <span className="drawer-label">Bookmarks</span>
          <span className="drawer-pull" />
        </div>
      </div>

      <div className="drawer-panels">
        {topics.map((topic, i) => (
          <section key={ids[i]} id={ids[i]} className="drawer-panel" aria-labelledby={`${ids[i]}-heading`}>
            <h3 id={`${ids[i]}-heading`} className="drawer-panel-heading">
              {topic.heading}{' '}
              <span className="drawer-panel-count">
                {topic.entries.length} {topic.entries.length === 1 ? 'article' : 'articles'}
              </span>
            </h3>
            {topic.entries.length > 0 ? (
              <ul className="index-cards">
                {topic.entries.map((e) => (
                  <li key={e.url} className="index-card">
                    <a href={e.url} target="_blank" rel="noopener noreferrer" className="index-card-title">
                      {e.title}
                    </a>
                    {e.source && <span className="index-card-source">{e.source}</span>}
                    {e.blurb && <p className="index-card-note">{e.blurb}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="room-empty">Bookmarks to come.</p>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
