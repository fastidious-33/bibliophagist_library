import Link from 'next/link';
import type { ShelfLanguage } from '@/lib/genres';
import type { LibraryPlan as Plan, PlanFamily, PlanGenre, PlanRoom } from '@/lib/genres/plan';

/**
 * The genres index drawn as a floor plan of the library, like an engraved
 * architect's plan (globals.css, "The library plan"): Fiction's rooms on
 * the west, Non-Fiction's on the east, a bookcase bay per family; the Hall
 * between them for genres on both sides, the balcony above it (dashed, a
 * floor up) for Young Readers and Comics, the stairs, the Language Room off
 * the Hall for books in languages other than English (each opens the
 * catalog filtered to it), the returns cart for genres not yet placed, and
 * the entrance. Where each genre goes: lib/genres/plan.ts; the rooms:
 * ROOMS in lib/genres/families.ts.
 */

const href = (g: PlanGenre) => `/catalog/genres/${g.slug}`;
const books = (n: number) => `${n} ${n === 1 ? 'book' : 'books'}`;

function GenreLines({ genres, center }: { genres: PlanGenre[]; center?: boolean }) {
  return (
    <ul className={`plan-bay-list${center ? ' plan-bay-list--center' : ''}`}>
      {genres.map((g) => (
        <li key={g.slug}>
          <Link href={href(g)}>{g.tag}</Link>
          <span className="plan-count" aria-label={books(g.count)}>
            {g.count}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Bay({ family }: { family: PlanFamily }) {
  return (
    <div className="plan-bay">
      <h4 className="plan-bay-name">{family.name}</h4>
      <GenreLines genres={family.genres} />
    </div>
  );
}

function Side({ id, label, rooms, edge }: { id: string; label: string; rooms: PlanRoom[]; edge: 'west' | 'east' }) {
  return (
    <section id={id} className={`plan-side plan-side--${edge}`} aria-label={label}>
      {rooms.map((room) => (
        <div key={room.name} className="plan-room">
          <h3 className="plan-room-name">{room.name}</h3>
          <div className="plan-bays">
            {room.families.map((f) => (
              <Bay key={f.name} family={f} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

/** A spiral stair, drawn as plans draw them: treads round a post, an arrow going up. */
function Stairs() {
  return (
    <svg className="plan-stairs" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="3" fill="currentColor" />
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <line
            key={i}
            x1={24 + Math.cos(a) * 3}
            y1={24 + Math.sin(a) * 3}
            x2={24 + Math.cos(a) * 20}
            y2={24 + Math.sin(a) * 20}
            stroke="currentColor"
            strokeWidth="0.8"
          />
        );
      })}
      <path d="M24 34 A10 10 0 1 1 33 19" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M30.5 16.5 L33.5 19.2 L29.6 20.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

/** A book cart, seen from above: a tray on four wheels. */
function Cart() {
  return (
    <svg className="plan-cart-icon" viewBox="0 0 40 24" aria-hidden="true" focusable="false">
      <rect x="4" y="4" width="32" height="16" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M4 12h32" stroke="currentColor" strokeWidth="0.8" />
      {[
        [4, 4],
        [36, 4],
        [4, 20],
        [36, 20],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill="currentColor" />
      ))}
    </svg>
  );
}

/** The Language Room: a small room off the Hall, a line per language. */
function LanguageRoom({ languages }: { languages: ShelfLanguage[] }) {
  return (
    <div id="languages" className="plan-annex">
      <h4 className="plan-annex-name">The Language Room</h4>
      <p className="plan-note">Beyond English</p>
      <ul className="plan-bay-list plan-bay-list--center">
        {languages.map((l) => (
          <li key={l.name}>
            <Link href={`/catalog?${new URLSearchParams({ language: l.name })}`}>{l.name}</Link>
            <span className="plan-count" aria-label={books(l.count)}>
              {l.count}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LibraryPlan({ plan, languages }: { plan: Plan; languages: ShelfLanguage[] }) {
  return (
    <div className="plan">
      <div className="plan-title">
        <p className="plan-title-main">Plan of the Library</p>
        <p className="plan-title-sub">the ground floor, with the balcony above the Hall</p>
      </div>
      <svg className="plan-compass" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <circle cx="20" cy="22" r="11" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M20 9 L23.5 22 L20 35 L16.5 22 Z" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M20 9 L23.5 22 L20 22 Z" fill="currentColor" />
        <text x="20" y="7" textAnchor="middle" fontSize="7" fill="currentColor">
          N
        </text>
      </svg>

      <Side id="fiction" label="Fiction" rooms={plan.fiction} edge="west" />

      <section id="hall" className="plan-hall" aria-labelledby="plan-hall-name">
        <h3 id="plan-hall-name" className="plan-room-name">
          The Hall
        </h3>
        {plan.hall.length > 0 && (
          <>
            <p className="plan-note">Shelved on both sides</p>
            <GenreLines genres={plan.hall} center />
          </>
        )}

        {plan.balcony.length > 0 && (
          <div className="plan-balcony">
            <h4 className="plan-balcony-name">The Balcony &middot; upstairs</h4>
            {plan.balcony.map((f) => (
              <div key={f.name} className="plan-balcony-family">
                <p className="plan-bay-name">{f.name}</p>
                <GenreLines genres={f.genres} center />
              </div>
            ))}
          </div>
        )}
        <Stairs />

        {languages.length > 0 && <LanguageRoom languages={languages} />}

        {plan.cart.length > 0 && (
          <div className="plan-cart">
            <Cart />
            <p className="plan-note">On the returns cart, waiting for a shelf</p>
            <GenreLines genres={plan.cart} center />
          </div>
        )}

        <Link href="/catalog" className="plan-entrance">
          Entrance &middot; search the catalog
        </Link>
      </section>

      <Side id="non-fiction" label="Non-Fiction" rooms={plan.nonFiction} edge="east" />
    </div>
  );
}
