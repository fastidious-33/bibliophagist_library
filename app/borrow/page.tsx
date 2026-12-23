import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Image from '@/components/SiteImage';
import Link from 'next/link';
import Painting from '@/components/Painting';
import Breadcrumbs, { BROWSE } from '@/components/Breadcrumbs';
import JoinOrInvite, { InviteText } from '@/components/JoinOrInvite';
import PageIndex from '@/components/PageIndex';
import { DEPOSIT_AMOUNT, SUBSCRIPTION_AMOUNT } from '@/lib/account';
import { SET_ASIDE_DAYS } from '@/lib/desk-requests';
import { MAX_MORE_TIME_ASKS, MORE_TIME_OPTIONS } from '@/lib/more-time';
import { DUE_SOON_DAYS, OVERDUE_EVERY_DAYS } from '@/lib/reminders';
import { DEFAULT_BORROW_LIMIT } from '@/lib/requests';
import { CONTACT, JOIN_FORM_URL, LIBRARY_EMAIL } from '@/lib/site';
import { MAX_WAITLISTS } from '@/lib/waitlist';
import { MAX_WISHLIST } from '@/lib/wishlist';
import { RuleIcon, type RuleIconName } from './icons';

export const metadata: Metadata = {
  title: 'How to borrow',
  description: 'How to borrow a book from the library, the rules for a borrower, and the rights of a reader.',
};

// Hardcoded for M1; M2 moves page copy to Sanity (M1-DESIGN.md).
const RULES: { icon: RuleIconName; text: string }[] = [
  {
    icon: 'damage',
    text: 'Don’t damage the book in any major way; if you do, please buy me a new one. Minor damage is understandable, at best.',
  },
  {
    icon: 'quarter',
    text: 'If you haven’t read a quarter of the book in a month (a fifth, for a bigger book), you probably aren’t going to read it soon. Bring it back.',
  },
  {
    icon: 'no-notes',
    text: 'Don’t scribble or make notes in my book. Not everyone likes annotations, so resist the urge, or buy your own copy.',
  },
  {
    icon: 'id',
    text: 'If I don’t know you personally, I’ll want your verified phone number, LinkedIn and Instagram.',
  },
  {
    icon: 'reply',
    text: 'I’ll send an update message, or an automated mail might turn up. Do reply; it’s for my peace of mind.',
  },
];

// Daniel Pennac's ten rights, quoted by title only, with credit.
const RIGHTS = [
  'The right not to read.',
  'The right to skip.',
  'The right not to finish a book.',
  'The right to reread.',
  'The right to read anything.',
  'The right to escapism.',
  'The right to read anywhere.',
  'The right to dip in.',
  'The right to read aloud.',
  'The right to be quiet.',
];

/** The volume numbers on the pile's spines. */
const VOLUMES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/**
 * Quentin Blake's illustration of the rights, once Walker Books gives
 * permission. Put the file in public/ and fill this in; it then replaces the
 * pile of books. `credit` is printed under the image as the permission asks.
 */
const RIGHTS_IMAGE: { src: string; width: number; height: number; alt: string; credit: string } | null = null;

/** Two lengths in words: "15, 30 or 45 days". */
const moreTimeChoices = `${MORE_TIME_OPTIONS.slice(0, -1)
  .map((o) => o.replace(' days', ''))
  .join(', ')} or ${MORE_TIME_OPTIONS[MORE_TIME_OPTIONS.length - 1]}`;

/**
 * The questions, grouped the way a borrower meets them. Every answer is
 * what the site actually does (the limits come from the code), so change
 * a limit there and the answer follows.
 */
const QUESTIONS: { heading: string; items: { q: string; a: ReactNode }[] }[] = [
  {
    heading: 'Your account',
    items: [
      {
        q: 'I’ve lost access to the email I joined with.',
        a: (
          <p>
            Message me. Once I&rsquo;ve checked it&rsquo;s you, I&rsquo;ll move your account to your new email. Nothing
            is lost.
          </p>
        ),
      },
      {
        q: 'How do I change my details?',
        a: (
          <p>
            Use &ldquo;Request a change&rdquo; on <Link href="/account">your account</Link>. I look it over, then update
            them.
          </p>
        ),
      },
      {
        q: 'What do you keep about me?',
        a: (
          <p>
            Only what lending needs. The <Link href="/privacy">privacy page</Link> lists all of it.
          </p>
        ),
      },
      {
        q: 'How do I leave, and get my deposit back?',
        a: (
          <p>
            Return any books you have, then delete your account from <Link href="/account">your account</Link>. I refund
            the ₹{DEPOSIT_AMOUNT} deposit.
          </p>
        ),
      },
    ],
  },
  {
    heading: 'Borrowing',
    items: [
      {
        q: 'How many books can I have at once?',
        a: (
          <p>
            {DEFAULT_BORROW_LIMIT === 2 ? 'Two' : DEFAULT_BORROW_LIMIT}. Books you have out and requests still waiting
            both count.
          </p>
        ),
      },
      {
        q: 'The book I want is out.',
        a: (
          <p>
            Join the waitlist on its page. First come, first served: when it&rsquo;s back, it goes to whoever is first
            in line. You can wait for up to {MAX_WAITLISTS} books, and waiting doesn&rsquo;t count against your limit.
          </p>
        ),
      },
      {
        q: 'Can I cancel a request?',
        a: <p>Yes, from your account, while it&rsquo;s still waiting for me. After that, message me.</p>,
      },
      {
        q: 'Can it be couriered?',
        a: (
          <p>
            Yes: choose &ldquo;By courier&rdquo; when you request it and give your address. You pay the courier; I email
            you to sort out sending it.
          </p>
        ),
      },
      {
        q: 'How long do I have to collect it?',
        a: (
          <p>
            Once I set a book aside for you, it waits {SET_ASIDE_DAYS} days. After that it goes back on the shelf, or to
            the next person in line.
          </p>
        ),
      },
    ],
  },
  {
    heading: 'Your wishlist',
    items: [
      {
        q: 'Can I save a book for later?',
        a: (
          <p>
            Yes: &ldquo;Save for later&rdquo; on a book&rsquo;s page puts it on your wishlist, whether it&rsquo;s on the
            shelf or out on loan. You can save up to {MAX_WISHLIST} books.
          </p>
        ),
      },
      {
        q: 'Where do I find it?',
        a: (
          <p>
            On the Wishlist tab of <Link href="/account?tab=wishlist">your account</Link>. Each book says whether
            it&rsquo;s on the shelf or on loan, with &ldquo;Request it now&rdquo; or &ldquo;Join the waitlist&rdquo;
            right there.
          </p>
        ),
      },
      {
        q: 'Who can see my wishlist?',
        a: <p>Only you. I see how many wishlists a book is on, never whose.</p>,
      },
      {
        q: 'When does a book come off it?',
        a: (
          <p>
            When you request it or join its waitlist, or when you take it off yourself: tap &ldquo;Saved&rdquo; on the
            book&rsquo;s page, or Remove on your account.
          </p>
        ),
      },
      {
        q: 'Can I keep one before my membership is active?',
        a: <p>Yes, from the moment I approve you. Requesting a book waits until your membership is active.</p>,
      },
    ],
  },
  {
    heading: 'While you have it',
    items: [
      {
        q: 'Will I get a reminder?',
        a: (
          <p>
            Yes, by email: {DUE_SOON_DAYS} days before it&rsquo;s due, on the day, and every {OVERDUE_EVERY_DAYS} days
            if it&rsquo;s late.
          </p>
        ),
      },
      {
        q: 'What if I need more time?',
        a: (
          <p>
            Ask from your account: {moreTimeChoices} more. I look at each ask myself. You can ask up to{' '}
            {MAX_MORE_TIME_ASKS} times for a book.
          </p>
        ),
      },
      {
        q: 'What happens if a book is late?',
        a: (
          <p>
            Your account pauses: you can&rsquo;t request anything new until it&rsquo;s back. Once it is, you can borrow
            again.
          </p>
        ),
      },
    ],
  },
  {
    heading: 'The Book Map',
    items: [
      {
        q: 'Can I add a place, or fix one?',
        a: (
          <p>
            Yes. <Link href="/map/suggest">Suggest a place</Link>, or use the flag on a place to tell me something has
            changed. Members can also offer to help keep the map, from their account.
          </p>
        ),
      },
    ],
  },
];

export default function BorrowPage() {
  return (
    <section className="section section--flush borrow-page">
      <Breadcrumbs trail={[BROWSE, { label: 'How to borrow' }]} />
      <div className="section-heading">
        <h1>How to borrow</h1>
      </div>

      <Painting slot="borrow" className="borrow-banner" priority sizes="(max-width: 1080px) 100vw, 1080px" />
      <p className="prose prose-lg borrow-intro">
        This is a personal library, lent out on trust. Joining takes a form and one payment; after that, borrowing is a
        button on each book&rsquo;s page. A few rules keep the books coming back.
      </p>

      <PageIndex
        items={[
          { id: 'how-it-works', label: 'How it works' },
          { id: 'borrower-rules-heading', label: 'Rules for a borrower' },
          { id: 'reader-rights-heading', label: 'Ten rights, one warning' },
          { id: 'faqs-heading', label: 'FAQs' },
        ]}
      />

      <section className="subsection" aria-labelledby="how-it-works">
        <h2 id="how-it-works" className="subhead">
          How it works
        </h2>
        {/* A real sequence (M3-BORROWING.md §4–§6), so the numbers carry information. */}
        <ol className="join-steps">
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              1
            </span>
            <p>
              <strong>Join.</strong>{' '}
              <JoinOrInvite
                whenOpen={
                  <>
                    <a href={JOIN_FORM_URL} target="_blank" rel="noopener noreferrer">
                      One form
                    </a>
                    : your details, and a yes to the rules below.
                  </>
                }
                whenClosed={
                  <>
                    One form: your details, and a yes to the rules below. <InviteText />
                  </>
                }
              />
            </p>
          </li>
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              2
            </span>
            <p>
              <strong>Wait for my yes.</strong> I look over every sign-up myself, and email you once I have.
            </p>
          </li>
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              3
            </span>
            <p>
              <strong>Pay once, by UPI.</strong> A ₹{DEPOSIT_AMOUNT} refundable deposit and ₹{SUBSCRIPTION_AMOUNT} for a
              lifetime membership; the approval email has the details.
            </p>
          </li>
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              4
            </span>
            <p>
              <strong>
                <Link href="/signin">Sign in</Link>
              </strong>{' '}
              with the email you joined with. Your account shows where things stand.
            </p>
          </li>
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              5
            </span>
            <p>
              <strong>Request a book</strong> from its page in the <Link href="/catalog">catalog</Link>, up to{' '}
              {DEFAULT_BORROW_LIMIT} at a time.
            </p>
          </li>
          <li className="join-step">
            <span className="step-number" aria-hidden="true">
              6
            </span>
            <p>
              <strong>Read it, then bring it back.</strong> A loan lasts a month.
            </p>
          </li>
        </ol>
      </section>

      <section className="subsection" aria-labelledby="borrower-rules-heading">
        <h2 id="borrower-rules-heading" className="subhead">
          Rules for a borrower
        </h2>
        <ul className="borrow-rules">
          {RULES.map((rule) => (
            <li key={rule.icon}>
              <RuleIcon name={rule.icon} />
              <span>{rule.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="subsection" aria-labelledby="reader-rights-heading">
        <h2 id="reader-rights-heading" className="subhead">
          Ten rights, one warning
        </h2>
        <p className="prose">
          A reader has rights too. These are Daniel Pennac&rsquo;s, from <cite>The Rights of the Reader</cite> (Walker
          Books).
        </p>
        {RIGHTS_IMAGE ? (
          <figure className="reader-rights-figure">
            <Image
              src={RIGHTS_IMAGE.src}
              width={RIGHTS_IMAGE.width}
              height={RIGHTS_IMAGE.height}
              alt={RIGHTS_IMAGE.alt}
              sizes="(max-width: 760px) 100vw, 640px"
            />
            <figcaption className="museum-label">{RIGHTS_IMAGE.credit}</figcaption>
          </figure>
        ) : (
          // A reader's pile: the ten rights as ten volumes lying flat, each
          // numbered on its spine as Pennac numbers them, with the warning
          // as a notice propped against it (globals.css, "The rights pile").
          <div className="rights-pile">
            <ol className="rights-stack">
              {RIGHTS.map((right, i) => (
                <li key={right} className="rights-book">
                  <span className="rights-vol" aria-hidden="true">
                    {VOLUMES[i]}
                  </span>
                  <span className="rights-title">{right.replace(/\.$/, '')}</span>
                </li>
              ))}
            </ol>
            <aside className="rights-notice" aria-label="The warning">
              <p className="rights-notice-label">Warning</p>
              <p className="rights-notice-text">
                Don&rsquo;t make fun of people who don&rsquo;t read &mdash; or they never will.
              </p>
            </aside>
          </div>
        )}
        {RIGHTS_IMAGE && (
          <p className="reader-warning">
            Don&rsquo;t make fun of people who don&rsquo;t read &mdash; or they never will.
          </p>
        )}
      </section>

      <section className="subsection" aria-labelledby="faqs-heading">
        <h2 id="faqs-heading" className="subhead">
          FAQs
        </h2>
        {QUESTIONS.map((group) => (
          // Each group folds shut under its heading, like the questions in it.
          <details key={group.heading} className="faq-group">
            <summary className="faq-heading">
              <h3>{group.heading}</h3>
            </summary>
            {group.items.map((item) => (
              // One name for all: opening a question closes the one before,
              // like a dropdown.
              <details key={item.q} className="faq-item" name="borrow-faq">
                <summary>{item.q}</summary>
                <div className="faq-answer">{item.a}</div>
              </details>
            ))}
          </details>
        ))}
        <p className="faq-more">
          Something else? Ask me on{' '}
          <a href={CONTACT.instagram} target="_blank" rel="noopener noreferrer">
            Instagram
          </a>{' '}
          or by <a href={`mailto:${LIBRARY_EMAIL}`}>email</a>.
        </p>
      </section>

      <div className="btn-row mt-lg">
        {/* While sign-ups are closed, step 1 above says how to ask for an invite. */}
        <JoinOrInvite
          whenOpen={
            <a href={JOIN_FORM_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
              Join the library
            </a>
          }
        />
        <Link href="/catalog" className="btn btn-secondary">
          Browse the catalog &rarr;
        </Link>
      </div>
    </section>
  );
}
