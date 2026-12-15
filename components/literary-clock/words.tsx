import type { CSSProperties, ReactNode } from 'react';

/**
 * A quote as one span per word, the time phrase's
 * words marked, line breaks kept, so the words can arrive one by one
 * (each span gets --w, its place in the quote).
 */
export function Words({ text, phrase, markClass }: { text: string; phrase: string; markClass: string }) {
  const lower = text.toLowerCase();
  const needle = phrase.toLowerCase();
  // [start, end) of every place the phrase appears.
  const marks: [number, number][] = [];
  for (let at = needle ? lower.indexOf(needle) : -1; at !== -1; at = lower.indexOf(needle, at + needle.length)) {
    marks.push([at, at + needle.length]);
  }
  const out: ReactNode[] = [];
  let w = 0;
  // A line break, other spaces, or a word.
  const re = /(\n)|([^\S\n]+)|(\S+)/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m[1]) out.push(<br key={`b${m.index}`} />);
    else if (m[2]) out.push(m[2]);
    else {
      const start = m.index;
      const marked = marks.some(([a, b]) => start < b && start + m[0].length > a);
      out.push(
        <span key={`w${start}`} className={marked ? markClass : undefined} style={{ '--w': w++ } as CSSProperties}>
          {m[0]}
        </span>,
      );
    }
  }
  return <>{out}</>;
}
