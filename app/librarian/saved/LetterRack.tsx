import type { CSSProperties } from 'react';
import type { EntryGroup } from '@/lib/sanity/content';

/**
 * Saved reading's newsletters as India Post inland letter cards standing in
 * a letter rack, a rack per Studio subheading with its name on a small
 * plate above: rows of cards leaning, a little overlapped, against slim
 * wooden rails. Each card is drawn after the real one, kept quiet: pale
 * blue with a faint paper grain, "अंतर्देशीय पत्र · INLAND LETTER CARD" in
 * one fine line, a perforated stamp, the newsletter's name in fountain-pen
 * blue after a handwritten "To,", its writer after "From", and on some
 * cards a round postmark with the newsletter's web address, each at its
 * own angle. Hovering or focusing a card lifts it a little. Each card is a
 * link to the newsletter. The room's note (the P.S.) follows as an India
 * Post postcard. Styles: globals.css, "Saved reading".
 */

const STAMPS = ['oxblood', 'blue', 'green', 'black'] as const;

/** The postmark's address: the link's host, without "www.", shortened if long. */
function postmarkAddress(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    return host.length > 26 ? `${host.slice(0, 25)}…` : host;
  } catch {
    return '';
  }
}

/** A round postmark: the address along its upper rim, "INDIA" across the middle. */
function Postmark({ id, address, turn }: { id: string; address: string; turn: number }) {
  return (
    <svg
      className="ilc-postmark"
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      style={{ '--pm-turn': `${turn}deg` } as CSSProperties}
    >
      <defs>
        <path id={id} d="M10 32a22 22 0 1 1 44 0" />
      </defs>
      <circle cx="32" cy="32" r="29" />
      <circle cx="32" cy="32" r="19" />
      <text className="ilc-postmark-address">
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {address}
        </textPath>
      </text>
      <text x="32" y="36" textAnchor="middle" className="ilc-postmark-mid">
        INDIA
      </text>
    </svg>
  );
}

export default function LetterRack({ groups, note }: { groups: EntryGroup[]; note?: string }) {
  return (
    <>
      {groups.map((group, gi) => (
        <section key={group.heading} id={group.id} className="subsection letter-rack" aria-labelledby={`rack-${gi}`}>
          <h2 id={`rack-${gi}`} className="letter-rack-plate">
            {group.heading}
          </h2>
          <ul className="letter-rack-rows">
            {group.entries.map((entry, ei) => (
              <li key={entry.url} className="letter-rack-slot">
                <a
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`ilc crate--${STAMPS[(gi + ei) % STAMPS.length]}`}
                >
                  <span className="ilc-head" aria-hidden="true">
                    <span lang="hi">अंतर्देशीय पत्र</span> · INLAND LETTER CARD
                  </span>
                  <span className="ilc-stamp" aria-hidden="true">
                    <span className="ilc-stamp-face">
                      <span>भारत INDIA</span>
                      <svg viewBox="0 0 24 16" focusable="false">
                        <path d="M12 3C9 1 5 1 2 2v12c3-1 7-1 10 1 3-2 7-2 10-1V2c-3-1-7-1-10 1Zm0 0v12" />
                      </svg>
                    </span>
                  </span>
                  {/* Postmarks on two cards in three, each at its own angle. */}
                  {ei % 3 !== 1 && (
                    <Postmark
                      id={`postmark-${gi}-${ei}`}
                      address={postmarkAddress(entry.url)}
                      turn={((ei * 37 + gi * 11) % 40) - 25}
                    />
                  )}
                  <span className="ilc-address">
                    <span className="ilc-to" aria-hidden="true">
                      To,
                    </span>
                    <span className="ilc-name">{entry.title}</span>
                  </span>
                  <span className="ilc-from">
                    <span className="ilc-from-word" aria-hidden="true">
                      From{' '}
                    </span>
                    {entry.source && <span className="visually-hidden">, by </span>}
                    {entry.source}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {note && (
        <aside className="postcard" aria-label="A note">
          <span className="postcard-head" aria-hidden="true">
            <span lang="hi">पोस्टकार्ड</span> POST CARD
          </span>
          <p>{note}</p>
        </aside>
      )}
    </>
  );
}
