'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLater } from '@/hooks/useLater';
import { announceSignedIn } from '@/lib/auth/signin-signal';

/**
 * The signed-in page's two ways on. Browsers only let a page close a tab
 * it opened itself, and the email app opened this one, so "Close this tab"
 * may be refused; then it says how. It also tells the tab that asked for
 * the link (if it's open) to move on now rather than at its next check.
 */
export default function CloseThisTab({ href, label }: { href: string; label: string }) {
  const [refused, setRefused] = useState(false);
  const later = useLater();

  useEffect(() => {
    announceSignedIn();
  }, []);

  function closeTab() {
    window.close();
    // Still here a moment later: the browser kept it open.
    later(() => setRefused(true), 300);
  }

  return (
    <>
      {refused && (
        <p className="member-hint" role="status">
          Your browser keeps this tab open. Close it with the &times; on the tab.
        </p>
      )}
      <div className="btn-row">
        <button type="button" className="btn btn-primary" onClick={closeTab}>
          Close this tab
        </button>
        <Link href={href} className="btn btn-secondary">
          {label}
        </Link>
      </div>
    </>
  );
}
