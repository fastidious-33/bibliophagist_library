import type { ReactNode } from 'react';

/**
 * Small line drawings for the borrower's rules on /borrow: one per rule,
 * drawn in the page's ink (currentColor), so they follow the theme. The
 * rules aren't a sequence, so these stand where numbers used to.
 */

export type RuleIconName = 'damage' | 'quarter' | 'no-notes' | 'id' | 'reply';

const DRAWINGS: Record<RuleIconName, ReactNode> = {
  // A page with a torn foot.
  damage: (
    <>
      <path d="M6 3h8.5L18 6.5V16l-2 1.6-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6V3z" />
      <path d="M14.5 3v3.5H18" />
      <path d="M9 8.5h4M9 11.5h5" />
    </>
  ),
  // A month, with a quarter of it read.
  quarter: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="1.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <circle cx="12" cy="14.75" r="3" />
      <path d="M12 14.75V11.75A3 3 0 0 1 15 14.75Z" fill="currentColor" />
    </>
  ),
  // A pen, struck through.
  'no-notes': (
    <>
      <path d="M6 18l1.3-4.2 8.4-8.4a1.9 1.9 0 0 1 2.7 2.7l-8.4 8.4L6 18z" />
      <path d="M14.5 6.6l2.7 2.7" />
      <path d="M4 4l16 16" />
    </>
  ),
  // An identity card.
  id: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10.5" r="2" />
      <path d="M5.5 15.8c.6-1.5 1.7-2.3 3-2.3s2.4.8 3 2.3" />
      <path d="M14 10h4M14 13h4" />
    </>
  ),
  // A letter.
  reply: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="1.5" />
      <path d="M3.6 7l8.4 6.2L20.4 7" />
    </>
  ),
};

export function RuleIcon({ name }: { name: RuleIconName }) {
  return (
    <svg
      className="rule-icon"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {DRAWINGS[name]}
    </svg>
  );
}
