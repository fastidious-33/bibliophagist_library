import type { ReactNode } from 'react';

/**
 * The gramophone in the Music room's record pop-up (RecordPlayer): an
 * ink-outlined illustration, lit from the upper left (the faces and edges
 * away from the light darker or drawn heavier): a sheesham cabinet
 * three-quarters on, with Rajasthani-style bone inlay on its front (a
 * beaded border and two flowering sprigs either side of the plate), turned
 * columns at its front corners and a scrolled apron on its base; the 78
 * turning on top (squashed into perspective, so its label turns in the
 * plane of the record); the soundbox on the record, the arm back to a
 * collar, and a curved neck rising from it, back, then over into a petal
 * horn painted in the shelf's colour. The crank on the cabinet's side, a
 * paper tag tied to it, is Start/Stop; faint sound drifts from the horn
 * while the song plays. The drawing's plan is 400 × 500. Styles:
 * globals.css, "Music room", the gramophone.
 */

/**
 * The horn, computed once (the drawing's 400 × 500 plan): a petal
 * ("flower") horn, ten painted steel petals with seams, its rim scalloped
 * where the petals meet, its narrow end at (338, 184) on the curved neck.
 * Inside it's painted in the shelf's colour, deepening toward the throat,
 * with a gold pinstripe inside the rim, as Victor's black horns and the
 * painted aftermarket horns were; outside, a darker shade of it, lit along
 * its upper edge.
 */
const HORN = {
  body: 'M338 184 Q281 106.4 273.6 47.7 L274.9 51.1 L275.8 54.5 L276.4 58.1 L276.5 61.8 L276.1 65.7 L275.4 69.6 L274.3 73.6 L272.7 77.6 L270.8 81.7 L268.5 85.9 L265.8 90.1 L262.7 94.2 L259.2 98.4 L255.4 102.5 L251.3 106.6 L246.8 110.7 L242 114.7 L237 118.6 L231.6 122.4 L226 126.1 L220.2 129.7 L214.2 133.2 L207.9 136.5 L201.5 139.6 L195 142.6 L188.3 145.4 L181.5 148 L174.7 150.4 L167.8 152.6 L160.9 154.6 L153.9 156.4 L147 157.9 L140.1 159.2 L133.4 160.3 L126.7 161.1 L120.1 161.7 L113.6 162.1 L107.4 162.1 L101.3 162 L95.4 161.6 Q173.9 147.4 338 184 Z',
  rim: 'M276.5 60.4 Q280.5 80.4 254.7 103.3 Q235 126.8 196.8 141.8 Q160.9 160 124.8 161.3 Q86.5 167.1 66.3 154.4 Q40.1 145.6 43.5 123.6 Q39.5 103.6 65.3 80.7 Q85 57.2 123.2 42.2 Q159.1 24 195.2 22.7 Q233.5 16.9 253.7 29.6 Q279.9 38.4 276.5 60.4 Z',
  pin: 'M268.3 62.6 Q272 81.2 248.1 102.5 Q229.8 124.4 194.2 138.3 Q160.8 155.2 127.3 156.5 Q91.6 161.9 72.8 150 Q48.5 141.8 51.7 121.4 Q48 102.8 71.9 81.5 Q90.2 59.6 125.8 45.7 Q159.2 28.8 192.7 27.5 Q228.4 22.1 247.2 34 Q271.5 42.2 268.3 62.6 Z',
  inner:
    'M215.4 86.9 L276.5 60.4 M215.4 86.9 L254.7 103.3 M215.4 86.9 L196.8 141.8 M215.4 86.9 L124.8 161.3 M215.4 86.9 L66.3 154.4 M215.4 86.9 L43.5 123.6 M215.4 86.9 L65.3 80.7 M215.4 86.9 L123.2 42.2 M215.4 86.9 L195.2 22.7 M215.4 86.9 L253.7 29.6',
  facets:
    'M215.4 86.9 L276.5 60.4 Q280.5 80.4 254.7 103.3 Z M215.4 86.9 L196.8 141.8 Q160.9 160 124.8 161.3 Z M215.4 86.9 L66.3 154.4 Q40.1 145.6 43.5 123.6 Z M215.4 86.9 L65.3 80.7 Q85 57.2 123.2 42.2 Z M215.4 86.9 L195.2 22.7 Q233.5 16.9 253.7 29.6 Z',
  outer:
    'M338 184 Q284.3 113.3 276.5 60.4 M338 184 Q274.2 133.4 254.7 103.3 M338 184 Q239.5 147.5 196.8 141.8 M338 184 Q193.5 150.3 124.8 161.3',
};

/**
 * The neck: up from its collar at the cabinet's back corner, back, then
 * over and forward into the horn. The tone arm: from the soundbox on the
 * record back to the collar.
 */
const NECK = 'M318 280C318 250 360 248 360 218C360 200 351 191 338 184';
const ARM = 'M266 299Q292 300 312 284';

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

/** The record on the gramophone: the disc and its label (from RecordPlayer), squashed into perspective. */
export default function Gramophone({
  record,
  playing,
  startLabel,
  onToggle,
}: {
  record: ReactNode;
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
          <radialGradient id="gramo-deep" gradientUnits="userSpaceOnUse" cx="215.4" cy="86.9" r="135">
            <stop offset="0" className="gramo-deep-0" />
            <stop offset="0.55" className="gramo-deep-1" />
            <stop offset="1" className="gramo-deep-2" />
          </radialGradient>
          <linearGradient
            id="gramo-horn-light"
            gradientUnits="userSpaceOnUse"
            x1="283.4"
            y1="71.4"
            x2="214.6"
            y2="204.6"
          >
            <stop offset="0" className="gramo-light-0" />
            <stop offset="0.4" className="gramo-light-1" />
            <stop offset="0.75" className="gramo-light-2" />
            <stop offset="1" className="gramo-light-3" />
          </linearGradient>
          {/* A sprig of bone inlay: a stem, four leaves, a flower, two seeds. */}
          <g id="gramo-vine" className="gramo-vine">
            <path className="gramo-vine-stem" d="M0 26C-7 12 7-4 0-20" />
            <ellipse cx="-4" cy="14" rx="4.5" ry="2" transform="rotate(-35 -4 14)" />
            <ellipse cx="4" cy="4" rx="4.5" ry="2" transform="rotate(35 4 4)" />
            <ellipse cx="-4" cy="-8" rx="4" ry="1.8" transform="rotate(-35 -4 -8)" />
            <ellipse cx="3.5" cy="19" rx="3.5" ry="1.6" transform="rotate(30 3.5 19)" />
            <circle cx="0" cy="-27" r="2.4" />
            <circle cx="3.8" cy="-24.2" r="2.4" />
            <circle cx="2.35" cy="-19.8" r="2.4" />
            <circle cx="-2.35" cy="-19.8" r="2.4" />
            <circle cx="-3.8" cy="-24.2" r="2.4" />
            <circle cx="0" cy="-23" r="1.4" className="gramo-vine-eye" />
            <circle cx="-6.5" cy="-1" r="0.9" />
            <circle cx="6.5" cy="-13" r="0.9" />
          </g>
        </defs>

        {/* The shadow on the table. */}
        <ellipse cx="196" cy="458" rx="165" ry="9" className="gramo-shadow" />

        {/* The neck, then the horn over its end: outside, lit from the upper left, then the painted inside. */}
        <g className="gramo-neck">
          <Tube d={NECK} />
        </g>
        <path className="gramo-horn-out" d={HORN.body} />
        <path className="gramo-horn-light" d={HORN.body} />
        <path className="gramo-seam" d={HORN.outer} />
        <path className="gramo-line gramo-stroke" d={HORN.body} />
        <path className="gramo-inside" d={HORN.rim} />
        <path className="gramo-facet" d={HORN.facets} />
        <path className="gramo-deep" d={HORN.rim} />
        <path className="gramo-inner-seam" d={HORN.inner} />
        <path className="gramo-pinstripe" d={HORN.pin} />
        <path className="gramo-line gramo-stroke gramo-rim" d={HORN.rim} />
        <ellipse
          cx="338"
          cy="184"
          rx="4"
          ry="8.5"
          transform="rotate(-152.7 338 184)"
          className="gramo-metal gramo-line"
        />
        {/* Sound, drifting out of the mouth while the song plays. */}
        {[0, 1, 2].map((i) => (
          <path key={i} className={`gramo-ring gramo-ring--${i}`} d={HORN.rim} />
        ))}

        {/* The cabinet, sheesham three-quarters on, in the light from the upper left. */}
        {/* The lid: its top, its moulded front edge, its side. */}
        <path className="gramo-wood-top gramo-line" d="M56 332H304L332 272H108Z" />
        {/* The body: its side (darker, an inlaid line round it), its front. */}
        <path className="gramo-wood-side gramo-line" d="M298 342 326 282V376L298 436Z" />
        <path className="gramo-inlay-line" d="M302 341 322 299V377L302 419Z" />
        <rect x="62" y="342" width="236" height="94" className="gramo-wood gramo-line" />
        {/* The front's bone inlay: a beaded border, a fine line inside it, a sprig either side of the plate. */}
        <rect x="78" y="352" width="204" height="74" className="gramo-inlay-band" />
        <rect x="78" y="352" width="204" height="74" className="gramo-inlay-beads" />
        <rect x="85" y="359" width="190" height="60" className="gramo-inlay-fine" />
        <use href="#gramo-vine" transform="translate(101 389)" />
        <use href="#gramo-vine" transform="translate(259 389) scale(-1 1)" />
        <rect x="120" y="377" width="120" height="22" rx="2" className="gramo-bone gramo-line gramo-thin" />
        <text x="180" y="392" textAnchor="middle" className="gramo-plate">
          BIBLIOPHAGIST
        </text>
        {/* Turned columns at the front corners. */}
        {[62, 288].map((x) => (
          <g key={x}>
            <rect x={x} y="342" width="10" height="94" className="gramo-wood-dark gramo-line" />
            <path className="gramo-column-shine" d={`M${x + 3} 348V430`} />
            {[347, 389, 431].map((y) => (
              <ellipse key={y} cx={x + 5} cy={y} rx="6.5" ry="2.6" className="gramo-wood-top gramo-line gramo-thin" />
            ))}
          </g>
        ))}
        <rect x="56" y="332" width="248" height="10" className="gramo-wood-dark gramo-line" />
        <path className="gramo-edge-shine" d="M58 334.5H302" />
        <path className="gramo-wood-deep gramo-line" d="M304 332 332 272V282L304 342Z" />
        {/* The base: its top, its front with a scrolled apron, its side, the feet. */}
        <path className="gramo-wood-dark gramo-line" d="M298 436 326 376H336L308 436Z" />
        <path
          className="gramo-wood-dark gramo-line"
          d="M52 436H308V448H276Q262 448 258 454Q180 463 102 454Q98 448 84 448H52Z"
        />
        <path className="gramo-wood-deep gramo-line" d="M308 436 336 376V388L308 448Z" />
        <rect x="56" y="448" width="26" height="8" rx="3" className="gramo-wood-deep gramo-line" />
        <rect x="278" y="448" width="26" height="8" rx="3" className="gramo-wood-deep gramo-line" />
        <rect x="325" y="388" width="10" height="6" rx="2" className="gramo-wood-deep gramo-line" />
        {/* Shade lines: the heavier edges on the side away from the light. */}
        <path className="gramo-shade" d="M56 342H304M52 448H84M276 448H308M332 272V282M336 376V388" />

        {/* The turntable under the record, its nickel rim catching the light. */}
        <ellipse cx="200" cy="305" rx="102" ry="27" className="gramo-platter" />
      </svg>

      <div className="gramo-record">{record}</div>

      <svg className="gramo-front" viewBox="0 0 400 500" aria-hidden="true" focusable="false">
        {/* The collar the neck rises from, the arm back to it, the soundbox on the record. */}
        <rect x="310" y="279" width="16" height="11" className="gramo-metal gramo-line" />
        <ellipse cx="318" cy="279" rx="8" ry="3" className="gramo-metal gramo-line" />
        <Tube d={ARM} />
        <ellipse cx="258" cy="298" rx="12" ry="14" className="gramo-nickel gramo-line" />
        <ellipse cx="258" cy="298" rx="7" ry="8.5" className="gramo-nickel-dark gramo-line gramo-thin" />
        <path className="gramo-line gramo-stroke" d="M257 312 256 319" />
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
            <path className="gramo-crank-shaft" d="M14 24H28" />
            <g className="gramo-crank-arm">
              <path d="M28 24V8H38" />
              <rect x="36" y="4" width="12" height="8" rx="3" />
            </g>
          </svg>
        </button>
      )}
    </div>
  );
}
