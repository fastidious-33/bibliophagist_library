/**
 * A saxophone in outline: mouthpiece, neck, body with three keys, the
 * U-bend and a flared bell. Drawn in the text's colour (currentColor); size
 * it with `className`. Used beside the jazz playlist link (body art).
 */
export default function SaxIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.5 2.5 7.5 3.6" strokeWidth="1.6" />
        <path d="M7.5 3.6C9.6 4.1 10.8 5.2 10.8 7v8c0 4.6 6.6 5.4 7.2.4l.3-2.6" strokeWidth="2.6" />
      </g>
      <path
        d="M16.2 13.2 15.4 9.6 21.4 7.4 20.2 11.2Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <circle cx="8.6" cy="9" r="0.9" fill="currentColor" />
      <circle cx="8.6" cy="11.6" r="0.9" fill="currentColor" />
      <circle cx="8.6" cy="14.2" r="0.9" fill="currentColor" />
    </svg>
  );
}
