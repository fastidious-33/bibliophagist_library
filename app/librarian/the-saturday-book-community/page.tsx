import type { Metadata } from 'next';
import Link from 'next/link';
import RoomPage from '@/components/RoomPage';
import { TSBC, TSBC_INITIATIVES, TSBC_INTRO, TSBC_ORIGIN } from '@/lib/librarian';

export const metadata: Metadata = {
  title: 'The Saturday Book Community',
  description: 'The book club I co-founded in Pune: how it started, what we run, and how to join.',
};

/**
 * The club in brief (PLAN.md, "The Saturday Book Community room"): static
 * text from lib/librarian.ts. Nothing links to the TSBC site while it's a
 * work in progress (2026-12-23): meetups are found on Instagram, and the
 * initiatives are named without links. The site's addresses are kept in
 * lib/librarian.ts (TSBC) for when it's live.
 */
export default function TsbcPage() {
  return (
    <RoomPage
      title="The Saturday Book Community"
      slot="librarianClub"
      intro={TSBC_INTRO}
      index={[
        { id: 'tsbc-origin-heading', label: 'How it started' },
        { id: 'tsbc-initiatives-heading', label: 'What we run' },
        { id: 'tsbc-join-heading', label: 'How to join' },
        { id: 'tsbc-elsewhere-heading', label: 'Elsewhere' },
      ]}
    >
      <section className="subsection" aria-labelledby="tsbc-origin-heading">
        <h2 id="tsbc-origin-heading" className="subhead">
          How it started
        </h2>
        {TSBC_ORIGIN.map((para) => (
          <p key={para} className="prose">
            {para}
          </p>
        ))}
        <p className="prose">
          <a href={TSBC.originStory} target="_blank" rel="noopener noreferrer">
            Read our origin story &rarr;
          </a>
        </p>
      </section>

      <section className="subsection" aria-labelledby="tsbc-initiatives-heading">
        <h2 id="tsbc-initiatives-heading" className="subhead">
          What we run
        </h2>
        {/* Named, not linked, while the TSBC site is a work in progress. */}
        <ul className="entry-list">
          {TSBC_INITIATIVES.map((e) => (
            <li key={e.title} className="entry">
              <span className="entry-title entry-title--plain">{e.title}</span>
              <p className="entry-blurb">{e.blurb}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="subsection" aria-labelledby="tsbc-join-heading">
        <h2 id="tsbc-join-heading" className="subhead">
          How to join
        </h2>
        {/* A real sequence, so the numbers carry information. */}
        <ol className="join-steps">
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              1
            </span>
            <p>
              <strong>Find the next meetup</strong> on our Instagram,{' '}
              <a href={TSBC.instagram} target="_blank" rel="noopener noreferrer">
                {TSBC.instagramHandle}
              </a>
              , and fill in its sign-up form.
            </p>
          </li>
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              2
            </span>
            <p>
              <strong>Show up to any meetup</strong>, usually Sundays, 4 to 6 PM.
            </p>
          </li>
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              3
            </span>
            <p>
              <strong>Join the WhatsApp community.</strong> Once you&rsquo;ve attended, you&rsquo;re added to it for
              future updates.
            </p>
          </li>
        </ol>
      </section>

      <section className="subsection" aria-labelledby="tsbc-elsewhere-heading">
        <h2 id="tsbc-elsewhere-heading" className="subhead">
          Elsewhere
        </h2>
        <dl className="contact-list">
          <div>
            <dt>Instagram</dt>
            <dd>
              <a href={TSBC.instagram} target="_blank" rel="noopener noreferrer">
                {TSBC.instagramHandle}
              </a>
            </dd>
          </div>
          <div>
            <dt>Substack</dt>
            <dd>
              <a href={TSBC.substack} target="_blank" rel="noopener noreferrer">
                thesaturdaybookcommunity.substack.com
              </a>
            </dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${TSBC.email}`}>{TSBC.email}</a>
            </dd>
          </div>
        </dl>
      </section>

      <p className="room-note">
        <Link href="/map">The Book Map</Link> began from TSBC&rsquo;s guides to Pune and Goa.
      </p>
    </RoomPage>
  );
}
