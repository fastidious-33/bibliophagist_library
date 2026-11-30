'use client';

import { useState } from 'react';

/**
 * A small "Copy" beside a value on an inbox card (a Book Map suggestion's
 * fields, to paste into Studio). The value is always shown beside it, for
 * browsers that block copying.
 */
export default function CopyButton({ text, what }: { text: string; what: string }) {
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => undefined);
  }

  return (
    <button type="button" className="text-button inbox-copy" onClick={copy}>
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      <span className="visually-hidden"> {what}</span>
    </button>
  );
}
