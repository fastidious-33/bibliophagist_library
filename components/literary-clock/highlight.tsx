import { Fragment, type ReactNode } from 'react';

/**
 * A quote with its time phrase marked wherever it appears, in any case
 * (the old clock split the quote on the phrase and lost the rest when it
 * appeared twice). Line breaks: kept, or shown as " / " on one-line
 * displays.
 */
export function Highlighted({
  text,
  phrase,
  className,
  breaks = 'keep',
}: {
  text: string;
  phrase: string;
  className: string;
  breaks?: 'keep' | 'slash';
}) {
  const lower = text.toLowerCase();
  const needle = phrase.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  let at = needle ? lower.indexOf(needle) : -1;
  while (at !== -1) {
    if (at > from) parts.push(lines(text.slice(from, at), breaks, from));
    parts.push(
      <mark key={`m${at}`} className={className}>
        {text.slice(at, at + phrase.length)}
      </mark>,
    );
    from = at + phrase.length;
    at = lower.indexOf(needle, from);
  }
  if (from < text.length) parts.push(lines(text.slice(from), breaks, from));
  return <>{parts}</>;
}

function lines(text: string, breaks: 'keep' | 'slash', key: number): ReactNode {
  return (
    <Fragment key={`t${key}`}>
      {text.split('\n').map((line, i) => (
        <Fragment key={i}>
          {i > 0 && (breaks === 'slash' ? ' / ' : <br />)}
          {line}
        </Fragment>
      ))}
    </Fragment>
  );
}
