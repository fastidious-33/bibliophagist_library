/**
 * A 78's paper label: the group's name curved round the rim inside a gold
 * ring, the source above the spindle hole, and (in the pop-up) the
 * playlist's name below it. `rimId` must be unique on the page: the curved
 * text follows a path by id. Styles: globals.css, "Music room".
 */

// The rim: a circle of radius 38 starting at the left, clockwise, so 25%
// along it is the top centre. Its top half holds about 17 spaced capitals;
// longer names are squeezed to fit.
const RIM_PATH = 'M12 50a38 38 0 1 1 76 0a38 38 0 1 1-76 0';
const RIM_FITS = 17;
const RIM_HALF = 112;

export default function RecordLabel({
  rimId,
  rim,
  source,
  name,
}: {
  rimId: string;
  rim: string;
  source?: string;
  name?: string;
}) {
  const caps = rim.toUpperCase();
  return (
    <span className="record-label" aria-hidden="true">
      <svg className="record-rim" viewBox="0 0 100 100" focusable="false">
        <defs>
          <path id={rimId} d={RIM_PATH} />
        </defs>
        <circle cx="50" cy="50" r="46" />
        <text textAnchor="middle">
          <textPath
            href={`#${rimId}`}
            startOffset="25%"
            {...(caps.length > RIM_FITS ? { textLength: RIM_HALF, lengthAdjust: 'spacingAndGlyphs' as const } : {})}
          >
            {caps}
          </textPath>
        </text>
      </svg>
      {source && <span className="record-source">{source}</span>}
      <span className="record-spindle" />
      {name && <span className="record-name">{name}</span>}
    </span>
  );
}
