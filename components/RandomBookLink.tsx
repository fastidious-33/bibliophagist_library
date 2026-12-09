/**
 * "Pull a random book", with the pulled-book mark. One component so the
 * wording and icon stay identical everywhere it appears.
 *
 * A plain <a>, not next/link: /catalog/random answers with a different book
 * each time, but the Next router remembers where a link led, so a second
 * pull from the book it landed on went nowhere until a refresh. A plain
 * link asks the server every time (a full page load), and isn't
 * prefetched either.
 */
/* eslint-disable @next/next/no-html-link-for-pages -- the plain <a> is the fix described above. */
export default function RandomBookLink({
  className = 'read-link',
  iconOnly = false,
  inHeader = false,
  mirror = false,
}: {
  className?: string;
  /** Just the mark, e.g. beside a heading. Named for screen readers, with
   *  a hover tooltip for mouse users; touch users rely on the text version
   *  appearing elsewhere on the site. */
  iconOnly?: boolean;
  /** The icon-only mark sized as a header button, beside the lamp. */
  inHeader?: boolean;
  /** A mirrored twin for the header, so the book flanks the links on
   *  both sides. Hidden from screen readers and the tab order, since the
   *  first one already offers the same link. */
  mirror?: boolean;
}) {
  if (iconOnly) {
    const classes = [
      'random-book-link',
      'random-book-link--icon',
      inHeader && 'random-book-link--header',
      mirror && 'random-book-link--mirror',
    ]
      .filter(Boolean)
      .join(' ');
    if (mirror) {
      return (
        <a href="/catalog/random" className={classes} aria-hidden="true" tabIndex={-1}>
          <PulledBookIcon />
        </a>
      );
    }
    return (
      <a
        href="/catalog/random"
        className={classes}
        aria-label="Pull a random book"
        title="Pull a random book"
      >
        <PulledBookIcon />
      </a>
    );
  }

  return (
    <a href="/catalog/random" className={`random-book-link ${className}`}>
      <PulledBookIcon />
      Pull a random book
    </a>
  );
}

// Two spines standing on a shelf line, the middle book tilted up and out —
// the one being pulled. currentColor, so it takes the link's colour and
// flips with the theme. The middle book has its own group so CSS can pull
// it further out on hover (globals.css, "Random book link").
function PulledBookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="3" y="7" width="4" height="14" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="17" y="7" width="4" height="14" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <g className="pulled-book">
        <rect x="9" y="3" width="5" height="16" rx="0.5" fill="currentColor" transform="rotate(-12 11.5 11)" />
      </g>
      <line x1="2" y1="21.5" x2="22" y2="21.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
