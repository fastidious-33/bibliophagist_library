import type { Metadata } from 'next';
import Link from 'next/link';
import RoomPage, { EntryList } from '@/components/RoomPage';
import { TSBC, TSBC_INITIATIVES, TSBC_INTRO, TSBC_ORIGIN } from '@/lib/librarian';

export const metadata: Metadata = {
  title: 'The Saturday Book Community',
  description: 'The book club I co-founded in Pune: how it started, what we run, and how to join.',
};

/**
 * The club in brief (PLAN.md, "The Saturday Book Community room"): static
 * text from lib/librarian.ts. The TSBC site keeps the details (meetups,
 * team, catalog), so every section points there.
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
        <EntryList entries={TSBC_INITIATIVES} />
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
              <strong>Find the next meetup</strong> on the{' '}
              <a href={TSBC.events} target="_blank" rel="noopener noreferrer">
                TSBC Events page
              </a>
              , and fill in its sign-up form.
            </p>
          </li>
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              2
            </span>
            <p>
              <strong>Come along.</strong>
            </p>
          </li>
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              3
            </span>
            <p>
              <strong>Join the WhatsApp community.</strong> You&rsquo;re added to it after the meetup.
            </p>
          </li>
        </ol>
      </section>

      <section className="subsection" aria-labelledby="tsbc-elsewhere-heading">
        <h2 id="tsbc-elsewhere-heading" className="subhead">
          Elsewhere
        </h2>
        <p>
          <a href={TSBC.site} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
            Visit the TSBC site &rarr;
          </a>
        </p>
        <p className="prose">
          Instagram:{' '}
          <a href={TSBC.instagram} target="_blank" rel="noopener noreferrer">
            {TSBC.instagramHandle}
          </a>
          . Substack:{' '}
          <a href={TSBC.substack} target="_blank" rel="noopener noreferrer">
            thesaturdaybookcommunity.substack.com
          </a>
          . Email: <a href={`mailto:${TSBC.email}`}>{TSBC.email}</a>.
        </p>
        <p className="prose">
          Meet{' '}
          <a href={TSBC.team} target="_blank" rel="noopener noreferrer">
            the rest of the team
          </a>{' '}
          on the TSBC site.
        </p>
      </section>

      <p className="room-note">
        <Link href="/map">The Book Map</Link> began from TSBC&rsquo;s guides to Pune and Goa.
      </p>
    </RoomPage>
  );
}
