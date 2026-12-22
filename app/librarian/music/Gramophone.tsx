import type { ReactNode } from 'react';

/**
 * The gramophone in the Music room's record pop-up (RecordPlayer), after an
 * Indian-made HMV-style one: an octagonal mahogany cabinet, three faces
 * showing, with rope moulding round its lid, gilt barley-twist columns at
 * its corners, a picture plate on its front (the record's cover painting,
 * lib/music-covers.ts, in a gilt frame) and a stepped base on block feet;
 * the 78 turning on top (squashed into perspective, so its label turns in
 * the plane of the record); a petal horn painted in the shelf's colour, a
 * floret pressed into each petal and dots along its seams picked out in
 * gold, a rolled rim; its narrow end curving down through gilt collars into
 * an elbow (held up by a rod from the lid) and forward to an upright nickel
 * soundbox on the record. The chrome crank on the front-right face, a paper
 * tag tied to it, is Start/Stop; faint sound drifts from the horn while the
 * song plays. Ink-outlined, lit from the upper left. The drawing's plan is
 * 400 × 500; its shapes were worked out once and are kept as path data.
 * Styles: globals.css, "Music room", the gramophone.
 */

/** The horn: its outside, rim, pinstripe, seams outside and in, alternate petals, and the neck. */
const BODY =
  'M316 170 Q264.8 97.2 259 40.9 L260.3 44.2 L261.1 47.6 L261.6 51.2 L261.7 54.9 L261.4 58.6 L260.7 62.5 L259.7 66.5 L258.3 70.5 L256.5 74.6 L254.3 78.7 L251.8 82.8 L248.9 87 L245.7 91.1 L242.2 95.2 L238.4 99.3 L234.3 103.4 L229.8 107.4 L225.1 111.3 L220.2 115.1 L215 118.9 L209.6 122.5 L203.9 126 L198.1 129.4 L192.2 132.6 L186.1 135.6 L179.8 138.5 L173.5 141.2 L167.1 143.7 L160.6 146.1 L154.1 148.2 L147.6 150.1 L141 151.8 L134.6 153.2 L128.1 154.4 L121.8 155.4 L115.5 156.2 L109.4 156.7 L103.4 157 L97.5 157 L91.8 156.8 Q164.8 140.4 316 170 Z';
const RIM =
  'M261.6 51.8 Q266.4 71.6 242.5 95 Q224.4 118.9 188 134.7 Q154 153.6 119 155.8 Q82 162.5 61.8 150.3 Q36 142.1 38.4 120.2 Q33.6 100.4 57.5 77 Q75.6 53.1 112 37.3 Q146 18.4 181 16.2 Q218 9.5 238.2 21.7 Q264 29.9 261.6 51.8 Z';
const PIN =
  'M252.7 54.6 Q257.1 72.8 235.1 94.3 Q218.4 116.3 184.9 130.8 Q153.6 148.2 121.5 150.2 Q87.4 156.4 68.9 145.1 Q45.1 137.6 47.3 117.4 Q42.9 99.2 64.9 77.7 Q81.6 55.7 115.1 41.2 Q146.4 23.8 178.5 21.8 Q212.6 15.6 231.1 26.9 Q254.9 34.4 252.7 54.6 Z';
const OUTER =
  'M316 170 Q267.7 103.1 261.6 51.8M316 170 Q259.2 123.6 242.5 95M316 170 Q226.8 138.7 188 134.7M316 170 Q182.8 142.6 119 155.8';
const INNER =
  'M202.9 80.9L258.3 52.9M202.9 80.9L239.7 94.7M202.9 80.9L186.8 133.2M202.9 80.9L119.9 153.7M202.9 80.9L64.5 148.3M202.9 80.9L41.7 119.1M202.9 80.9L60.3 77.3M202.9 80.9L113.2 38.8M202.9 80.9L180.1 18.3M202.9 80.9L235.5 23.7';
const FACETS =
  'M202.9 80.9 L261.6 51.8 Q266.4 71.6 242.5 95 ZM202.9 80.9 L188 134.7 Q154 153.6 119 155.8 ZM202.9 80.9 L61.8 150.3 Q36 142.1 38.4 120.2 ZM202.9 80.9 L57.5 77 Q75.6 53.1 112 37.3 ZM202.9 80.9 L181 16.2 Q218 9.5 238.2 21.7 Z';
const NECK = 'M316 170C335.6 179.9 334 204 318 214C304 222 286 226 270 236';

/** A round tube: a dark edge, its painted body, shade on the side away from the light and a highlight on the side toward it. */
function Tube({ d }: { d: string }) {
  return (
    <>
      <path className="gramo-tube-edge" d={d} />
      <path className="gramo-tube-body" d={d} />
      <path className="gramo-tube-shade" d={d} transform="translate(1.6 1.2)" />
      <path className="gramo-tube-shine" d={d} transform="translate(-1.6 -1.2)" />
    </>
  );
}

export default function Gramophone({
  record,
  cover,
  playing,
  startLabel,
  onToggle,
}: {
  /** The record: the disc and its label (from RecordPlayer). */
  record: ReactNode;
  /** The record's cover painting, for the plate on the front; a plain plate without one. */
  cover: string | null;
  /** The song is playing: the record turns and the horn sounds. */
  playing: boolean;
  /** Start / Stop, or null when the record has no preview song. */
  startLabel: string | null;
  onToggle: () => void;
}) {
  return (
    <div className={`gramo${playing ? ' is-sounding' : ''}`}>
      <svg className="gramo-back" viewBox="0 0 400 500" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id="gramo-deep" gradientUnits="userSpaceOnUse" cx="202.9" cy="80.9" r="135">
            <stop offset="0" className="gramo-deep-0" />
            <stop offset="0.55" className="gramo-deep-1" />
            <stop offset="1" className="gramo-deep-2" />
          </radialGradient>
          <linearGradient
            id="gramo-horn-light"
            gradientUnits="userSpaceOnUse"
            x1="266.9"
            y1="61.1"
            x2="199.1"
            y2="194.9"
          >
            <stop offset="0" className="gramo-light-0" />
            <stop offset="0.4" className="gramo-light-1" />
            <stop offset="0.75" className="gramo-light-2" />
            <stop offset="1" className="gramo-light-3" />
          </linearGradient>
          <linearGradient id="gramo-gilt-grad">
            <stop offset="0" className="gramo-gilt-0" />
            <stop offset="0.35" className="gramo-gilt-1" />
            <stop offset="0.6" className="gramo-gilt-2" />
            <stop offset="1" className="gramo-gilt-3" />
          </linearGradient>
          <linearGradient id="gramo-gloss-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="gramo-gloss-0" />
            <stop offset="0.5" className="gramo-gloss-1" />
            <stop offset="1" className="gramo-gloss-2" />
          </linearGradient>
          <g id="gramo-floret">
            <ellipse cx="0" cy="-3.6" rx="1.3" ry="2.6" transform="rotate(0 0 0)" />
            <ellipse cx="0" cy="-3.6" rx="1.3" ry="2.6" transform="rotate(45 0 0)" />
            <ellipse cx="0" cy="-3.6" rx="1.3" ry="2.6" transform="rotate(90 0 0)" />
            <ellipse cx="0" cy="-3.6" rx="1.3" ry="2.6" transform="rotate(135 0 0)" />
            <ellipse cx="0" cy="-3.6" rx="1.3" ry="2.6" transform="rotate(180 0 0)" />
            <ellipse cx="0" cy="-3.6" rx="1.3" ry="2.6" transform="rotate(225 0 0)" />
            <ellipse cx="0" cy="-3.6" rx="1.3" ry="2.6" transform="rotate(270 0 0)" />
            <ellipse cx="0" cy="-3.6" rx="1.3" ry="2.6" transform="rotate(315 0 0)" />
            <circle cx="0" cy="0" r="1.5" />
          </g>
        </defs>
        <ellipse cx="200" cy="467.6" rx="175" ry="10" className="gramo-shadow" />
        <path
          className="gramo-wood-top gramo-line"
          d="M342.3 411.2 258.9 441.2 141.1 441.2 57.7 411.2 57.7 368.8 141.1 338.8 258.9 338.8 342.3 368.8Z"
        />
        <path className="gramo-wood-2 gramo-line" d="M342.3 411.2 258.9 441.2 258.9 455.2 342.3 425.2Z" />
        <path className="gramo-wood-1 gramo-line" d="M258.9 441.2 141.1 441.2 141.1 455.2 258.9 455.2Z" />
        <path className="gramo-wood-1 gramo-line" d="M141.1 441.2 57.7 411.2 57.7 425.2 141.1 455.2Z" />
        <path
          className="gramo-wood-top gramo-line"
          d="M334.9 398.1 255.9 426.6 144.1 426.6 65.1 398.1 65.1 357.9 144.1 329.4 255.9 329.4 334.9 357.9Z"
        />
        <path className="gramo-wood-2 gramo-line" d="M334.9 398.1 255.9 426.6 255.9 438.6 334.9 410.1Z" />
        <path className="gramo-wood-1 gramo-line" d="M255.9 426.6 144.1 426.6 144.1 438.6 255.9 438.6Z" />
        <path className="gramo-wood-1 gramo-line" d="M144.1 426.6 65.1 398.1 65.1 410.1 144.1 438.6Z" />
        <rect x="336.3" y="424.2" width="12" height="7" rx="2" className="gramo-wood-4 gramo-line" />
        <rect x="252.9" y="454.2" width="12" height="7" rx="2" className="gramo-wood-4 gramo-line" />
        <rect x="135.1" y="454.2" width="12" height="7" rx="2" className="gramo-wood-4 gramo-line" />
        <rect x="51.7" y="424.2" width="12" height="7" rx="2" className="gramo-wood-4 gramo-line" />
        <path className="gramo-wood-2 gramo-line" d="M329.3 297.3 253.6 324.6 253.6 424.6 329.3 397.3Z" />
        <path className="gramo-wood-1 gramo-line" d="M253.6 324.6 146.4 324.6 146.4 424.6 253.6 424.6Z" />
        <path className="gramo-wood-1 gramo-line" d="M146.4 324.6 70.7 297.3 70.7 397.3 146.4 424.6Z" />
        <text x="200" y="347.6" textAnchor="middle" className="gramo-plate-name">
          BIBLIOPHAGIST
        </text>
        <rect x="170" y="353.6" width="60" height="50" className="gramo-gilt gramo-line gramo-thin" />
        {cover ? (
          <image href={cover} x="174" y="357.6" width="52" height="42" preserveAspectRatio="xMidYMid slice" />
        ) : (
          <>
            <rect className="gramo-plate-blank" x="174" y="357.6" width="52" height="42" />
            <use href="#gramo-floret" transform="translate(200 378.6) scale(2.6)" />
          </>
        )}
        <rect x="327.1" y="305.7" width="10" height="84" className="gramo-gilt gramo-line gramo-thin" />
        <path
          className="gramo-twist"
          d="M327.1 307.7Q332.1 310.4 337.1 313.7M327.1 313.7Q332.1 316.4 337.1 319.7M327.1 319.7Q332.1 322.4 337.1 325.7M327.1 325.7Q332.1 328.4 337.1 331.7M327.1 331.7Q332.1 334.4 337.1 337.7M327.1 337.7Q332.1 340.4 337.1 343.7M327.1 343.7Q332.1 346.4 337.1 349.7M327.1 349.7Q332.1 352.4 337.1 355.7M327.1 355.7Q332.1 358.4 337.1 361.7M327.1 361.7Q332.1 364.4 337.1 367.7M327.1 367.7Q332.1 370.4 337.1 373.7M327.1 373.7Q332.1 376.4 337.1 379.7M327.1 379.7Q332.1 382.4 337.1 385.7M327.1 385.7Q332.1 388.4 337.1 391.7"
        />
        <ellipse cx="332.1" cy="303.7" rx="7" ry="3" className="gramo-wood-2 gramo-line gramo-thin" />
        <ellipse cx="332.1" cy="391.7" rx="7" ry="3" className="gramo-wood-2 gramo-line gramo-thin" />
        <rect x="249.7" y="333.6" width="10" height="84" className="gramo-gilt gramo-line gramo-thin" />
        <path
          className="gramo-twist"
          d="M249.7 335.6Q254.7 338.3 259.7 341.6M249.7 341.6Q254.7 344.3 259.7 347.6M249.7 347.6Q254.7 350.3 259.7 353.6M249.7 353.6Q254.7 356.3 259.7 359.6M249.7 359.6Q254.7 362.3 259.7 365.6M249.7 365.6Q254.7 368.3 259.7 371.6M249.7 371.6Q254.7 374.3 259.7 377.6M249.7 377.6Q254.7 380.3 259.7 383.6M249.7 383.6Q254.7 386.3 259.7 389.6M249.7 389.6Q254.7 392.3 259.7 395.6M249.7 395.6Q254.7 398.3 259.7 401.6M249.7 401.6Q254.7 404.3 259.7 407.6M249.7 407.6Q254.7 410.3 259.7 413.6M249.7 413.6Q254.7 416.3 259.7 419.6"
        />
        <ellipse cx="254.7" cy="331.6" rx="7" ry="3" className="gramo-wood-2 gramo-line gramo-thin" />
        <ellipse cx="254.7" cy="419.6" rx="7" ry="3" className="gramo-wood-2 gramo-line gramo-thin" />
        <rect x="140.3" y="333.6" width="10" height="84" className="gramo-gilt gramo-line gramo-thin" />
        <path
          className="gramo-twist"
          d="M140.3 335.6Q145.3 338.3 150.3 341.6M140.3 341.6Q145.3 344.3 150.3 347.6M140.3 347.6Q145.3 350.3 150.3 353.6M140.3 353.6Q145.3 356.3 150.3 359.6M140.3 359.6Q145.3 362.3 150.3 365.6M140.3 365.6Q145.3 368.3 150.3 371.6M140.3 371.6Q145.3 374.3 150.3 377.6M140.3 377.6Q145.3 380.3 150.3 383.6M140.3 383.6Q145.3 386.3 150.3 389.6M140.3 389.6Q145.3 392.3 150.3 395.6M140.3 395.6Q145.3 398.3 150.3 401.6M140.3 401.6Q145.3 404.3 150.3 407.6M140.3 407.6Q145.3 410.3 150.3 413.6M140.3 413.6Q145.3 416.3 150.3 419.6"
        />
        <ellipse cx="145.3" cy="331.6" rx="7" ry="3" className="gramo-wood-2 gramo-line gramo-thin" />
        <ellipse cx="145.3" cy="419.6" rx="7" ry="3" className="gramo-wood-2 gramo-line gramo-thin" />
        <rect x="62.9" y="305.7" width="10" height="84" className="gramo-gilt gramo-line gramo-thin" />
        <path
          className="gramo-twist"
          d="M62.9 307.7Q67.9 310.4 72.9 313.7M62.9 313.7Q67.9 316.4 72.9 319.7M62.9 319.7Q67.9 322.4 72.9 325.7M62.9 325.7Q67.9 328.4 72.9 331.7M62.9 331.7Q67.9 334.4 72.9 337.7M62.9 337.7Q67.9 340.4 72.9 343.7M62.9 343.7Q67.9 346.4 72.9 349.7M62.9 349.7Q67.9 352.4 72.9 355.7M62.9 355.7Q67.9 358.4 72.9 361.7M62.9 361.7Q67.9 364.4 72.9 367.7M62.9 367.7Q67.9 370.4 72.9 373.7M62.9 373.7Q67.9 376.4 72.9 379.7M62.9 379.7Q67.9 382.4 72.9 385.7M62.9 385.7Q67.9 388.4 72.9 391.7"
        />
        <ellipse cx="67.9" cy="303.7" rx="7" ry="3" className="gramo-wood-2 gramo-line gramo-thin" />
        <ellipse cx="67.9" cy="391.7" rx="7" ry="3" className="gramo-wood-2 gramo-line gramo-thin" />
        <path
          className="gramo-wood-top gramo-line"
          d="M340.4 288.9 258.2 318.6 141.8 318.6 59.6 288.9 59.6 247.1 141.8 217.4 258.2 217.4 340.4 247.1Z"
        />
        <path
          className="gramo-gloss"
          d="M340.4 288.9 258.2 318.6 141.8 318.6 59.6 288.9 59.6 247.1 141.8 217.4 258.2 217.4 340.4 247.1Z"
        />
        <path className="gramo-wood-1 gramo-line" d="M340.4 288.9 258.2 318.6 258.2 328.6 340.4 298.9Z" />
        <path className="gramo-wood-1 gramo-line" d="M258.2 318.6 141.8 318.6 141.8 328.6 258.2 328.6Z" />
        <path className="gramo-wood-1 gramo-line" d="M141.8 318.6 59.6 288.9 59.6 298.9 141.8 328.6Z" />
        <path className="gramo-rope-base" d="M340.4 288.9 258.2 318.6 141.8 318.6 59.6 288.9" />
        <path
          className="gramo-rope-twist"
          d="M344.4 291.4L336.5 286.5M340.2 292.8L332.4 288M336.1 294.3L328.3 289.5M332 295.8L324.2 291M327.9 297.3L320 292.5M323.8 298.8L315.9 293.9M319.7 300.2L311.8 295.4M315.6 301.7L307.7 296.9M311.5 303.2L303.6 298.4M307.3 304.7L299.5 299.9M303.2 306.2L295.4 301.3M299.1 307.6L291.3 302.8M295 309.1L287.1 304.3M290.9 310.6L283 305.8M286.8 312.1L278.9 307.3M282.7 313.6L274.8 308.7M278.5 315L270.7 310.2M274.4 316.5L266.6 311.7M270.3 318L262.5 313.2M266.2 319.5L258.4 314.7M262.1 321L254.2 316.1M261 322.2L255.3 315M256.7 322.2L251 315M252.4 322.2L246.7 315M248.1 322.2L242.4 315M243.8 322.2L238.1 315M239.5 322.2L233.7 315M235.2 322.2L229.4 315M230.9 322.2L225.1 315M226.6 322.2L220.8 315M222.3 322.2L216.5 315M218 322.2L212.2 315M213.7 322.2L207.9 315M209.3 322.2L203.6 315M205 322.2L199.3 315M200.7 322.2L195 315M196.4 322.2L190.7 315M192.1 322.2L186.3 315M187.8 322.2L182 315M183.5 322.2L177.7 315M179.2 322.2L173.4 315M174.9 322.2L169.1 315M170.6 322.2L164.8 315M166.3 322.2L160.5 315M161.9 322.2L156.2 315M157.6 322.2L151.9 315M153.3 322.2L147.6 315M149 322.2L143.3 315M144.7 322.2L139 315M143.3 322.9L140.3 314.2M139.2 321.4L136.2 312.7M135.1 320L132.1 311.2M131 318.5L128 309.7M126.9 317L123.9 308.3M122.8 315.5L119.8 306.8M118.6 314L115.7 305.3M114.5 312.6L111.6 303.8M110.4 311.1L107.4 302.3M106.3 309.6L103.3 300.9M102.2 308.1L99.2 299.4M98.1 306.6L95.1 297.9M94 305.1L91 296.4M89.9 303.7L86.9 294.9M85.7 302.2L82.8 293.5M81.6 300.7L78.6 292M77.5 299.2L74.5 290.5M73.4 297.7L70.4 289M69.3 296.3L66.3 287.5M65.2 294.8L62.2 286.1M61.1 293.3L58.1 284.6"
        />
        <ellipse cx="200" cy="270" rx="106" ry="39" className="gramo-platter-rim gramo-line" />
        <ellipse cx="200" cy="268" rx="102" ry="36.5" className="gramo-platter" />
        <path className="gramo-rod" d="M318 214V238" />
        <ellipse cx="318" cy="238" rx="5" ry="2" className="gramo-chrome-fill gramo-line gramo-thin" />
        <g className="gramo-neck">
          <Tube d={NECK} />
        </g>
        <path className="gramo-horn-out" d={BODY} />
        <path className="gramo-horn-light" d={BODY} />
        <path className="gramo-rib-dark" d={OUTER} />
        <path className="gramo-rib-light" d={OUTER} transform="translate(-1 -1)" />
        <use href="#gramo-floret" transform="translate(275.4 107.2) scale(0.75)" />
        <use href="#gramo-floret" transform="translate(250.6 134.2) scale(0.75)" />
        <use href="#gramo-floret" transform="translate(208.2 153.3) scale(0.75)" />
        <path className="gramo-line gramo-stroke" d={BODY} />
        <path className="gramo-inside" d={RIM} />
        <path className="gramo-facet" d={FACETS} />
        <path className="gramo-deep" d={RIM} />
        <path className="gramo-dots" d={INNER} />
        <use href="#gramo-floret" transform="translate(237.7 75.7) scale(0.65)" />
        <use href="#gramo-floret" transform="translate(212.9 103.6) scale(0.55)" />
        <use href="#gramo-floret" transform="translate(171.4 124) scale(0.98)" />
        <use href="#gramo-floret" transform="translate(128.9 129.3) scale(1.25)" />
        <use href="#gramo-floret" transform="translate(101.8 117.3) scale(1.25)" />
        <use href="#gramo-floret" transform="translate(100.4 92.6) scale(1.25)" />
        <use href="#gramo-floret" transform="translate(125.2 64.7) scale(1.25)" />
        <use href="#gramo-floret" transform="translate(166.7 44.3) scale(0.95)" />
        <use href="#gramo-floret" transform="translate(209.2 39.1) scale(0.78)" />
        <use href="#gramo-floret" transform="translate(236.3 51) scale(0.82)" />
        <path className="gramo-pinstripe" d={PIN} />
        <path className="gramo-rim-edge" d={RIM} />
        <path className="gramo-rim-roll" d={RIM} />
        <path className="gramo-rim-shine" d={RIM} transform="translate(-0.8 -1)" />
        <ellipse
          cx="316"
          cy="170"
          rx="4.5"
          ry="9"
          transform="rotate(-153.2 316 170)"
          className="gramo-gilt gramo-line gramo-thin"
        />
        <ellipse
          cx="308"
          cy="165.9"
          rx="4"
          ry="7.5"
          transform="rotate(-153.2 308 165.9)"
          className="gramo-gilt gramo-line gramo-thin"
        />
        <ellipse cx="318" cy="212" rx="8" ry="6" className="gramo-gilt gramo-line gramo-thin" />
        {/* Sound, drifting out of the mouth while the song plays. */}
        {[0, 1, 2].map((i) => (
          <path key={i} className={`gramo-ring gramo-ring--${i}`} d={RIM} />
        ))}
      </svg>

      <div className="gramo-record">{record}</div>

      <svg className="gramo-front" viewBox="0 0 400 500" aria-hidden="true" focusable="false">
        {/* The soundbox, upright on the record, its grille cut as a flower. */}
        <ellipse cx="262" cy="240" rx="10" ry="16" className="gramo-nickel gramo-line" />
        <ellipse cx="262" cy="240" rx="6.5" ry="11" className="gramo-nickel-dark gramo-line gramo-thin" />
        <use href="#gramo-floret" transform="translate(262 240) scale(0.75 1.15)" className="gramo-grille" />
        <path className="gramo-line gramo-stroke" d="M262 256 263 263" />
      </svg>

      {startLabel && (
        <button
          type="button"
          className="gramo-crank"
          onClick={onToggle}
          aria-label={playing ? 'Pause the preview' : 'Play the preview'}
        >
          <svg viewBox="0 0 70 84" aria-hidden="true" focusable="false">
            {/* A paper tag tied to the crank's shaft: Start or Stop. */}
            <path className="gramo-tag-string" d="M20 24Q17 38 24 49" />
            <g className="gramo-tag" transform="rotate(-5 24 44)">
              <path d="M4 50 10 44H38L44 50V70H4Z" />
              <circle cx="24" cy="49" r="1.6" />
              <text x="24" y="63" textAnchor="middle">
                {startLabel.toUpperCase()}
              </text>
            </g>
            <ellipse className="gramo-crank-hub" cx="14" cy="24" rx="3" ry="5" />
            <path className="gramo-chrome-edge" d="M14 24H28" />
            <path className="gramo-chrome" d="M14 24H28" />
            <g className="gramo-crank-arm">
              <path className="gramo-chrome-edge" d="M28 24V8H38" />
              <path className="gramo-chrome" d="M28 24V8H38" />
              <rect className="gramo-handle" x="36" y="3.5" width="14" height="9" rx="4" />
            </g>
          </svg>
        </button>
      )}
    </div>
  );
}
