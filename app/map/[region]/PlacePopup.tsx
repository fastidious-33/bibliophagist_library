'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import {
  CLUB_STYLE_LABELS,
  LANGUAGE_LABELS,
  PLACE_KINDS,
  STOCK_LABELS,
  type Place,
  type PlaceKind,
} from '@/lib/places-shared';

/**
 * A place's page on The Book Map (PlaceList): set like a page from an old
 * printed guide, the same for every kind, on a scan of real aged paper
 * (public/textures/old-page.webp, credited on /sources). A running head
 * (The Book Map · region), the name with a printer's ornament, the kind
 * and area in small caps, its marks and details, the librarian's note as
 * the text (with a drop cap), "good for" and where it moved to, the links
 * set as footnotes, and its number in the list as the folio. A thumb-index
 * tab in the kind's colour on its outer edge.
 *
 * In the middle of the screen, never above the map's search slip: its top
 * follows the slip's bottom edge (or the site header, once the slip has
 * scrolled away). ✕, Esc, Back or a click beside it close it, and focus
 * goes back to the bookmark.
 *
 * Open is driven by the address (#place-id, see PlaceList), so a shared
 * link opens it; this only shows and hides the dialog to match.
 */

export const kindLabel = (kind: PlaceKind) => PLACE_KINDS.find((k) => k.value === kind)?.label ?? kind;

/** The kind's own colour (globals.css, --kind-*), for its stripe, stamp and tassel. */
export const kindStyle = (kind: PlaceKind) => ({ '--kind': `var(--kind-${kind})` }) as CSSProperties;

/** "Baner", or "Baner, Pune" outside an area group; "Online" for online places. */
export function placeWhere(place: Place, showRegion: boolean): string {
  return place.online ? 'Online' : [place.area, showRegion ? place.region?.name : null].filter(Boolean).join(', ');
}

/** Club style, languages and stock, for the one-line details. */
export function placeDetails(place: Place): string[] {
  return [
    place.clubStyle && CLUB_STYLE_LABELS[place.clubStyle],
    ...place.languages.map((l) => LANGUAGE_LABELS[l] ?? l),
    place.stock && STOCK_LABELS[place.stock],
  ].filter((d): d is string => Boolean(d));
}

/** Whether the pop-up has anything the list's bookmark doesn't show. */
export const hasMore = (place: Place) =>
  Boolean(place.note || place.goodFor.length > 0 || place.movedTo || place.link || place.instagram);

/** The "Something wrong?" link: a flag on the bookmark, and in the pop-up. */
export function FixLink({ place }: { place: Place }) {
  return (
    <Link
      href={`/map/suggest?fix=${encodeURIComponent(place.id)}`}
      className="place-fix"
      title="Something wrong? Tell me"
    >
      <FlagIcon />
      <span className="visually-hidden">Something wrong with {place.name}? Tell me</span>
    </Link>
  );
}

/** The "Something wrong?" flag: on each bookmark, and in the line above the list that explains it. */
export function FlagIcon() {
  return (
    <svg className="flag-icon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" focusable="false">
      <path d="M3.5 14.5V2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path
        d="M3.5 2.6c1.6-.9 3-.9 4.4 0s2.9.9 4.6 0v6.2c-1.7.9-3.1.9-4.6 0s-2.8-.9-4.4 0"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

/** Room left above the page: below the search slip while it's on screen, else below the header. */
const GAP = 12;
function pageTop(): number {
  const header = document.querySelector('.site-header')?.getBoundingClientRect();
  const slip = document.querySelector('.map-toolbar')?.getBoundingClientRect();
  let top = Math.max(GAP, header && header.bottom > 0 ? header.bottom + GAP : 0);
  if (slip && slip.bottom > 0) top = Math.max(top, slip.bottom + GAP);
  // Never squeeze the page into a sliver: at most halfway down the screen.
  return Math.round(Math.min(top, window.innerHeight * 0.5));
}

export default function PlacePopup({
  place,
  showRegion,
  folio,
  pageNumber,
  onClose,
}: {
  place: Place | null;
  showRegion: boolean;
  /** The region's name, for the running head. */
  folio?: string;
  /** The place's number in the list as shown, for the foot of the page. */
  pageNumber?: number;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The bookmark it was opened from, to hand focus back to on closing.
  const openerId = useRef<string | null>(null);

  // Show or hide the page to match the address.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (place) {
      dialog.style.setProperty('--page-top', `${pageTop()}px`);
      if (!dialog.open) dialog.showModal();
      openerId.current = place.id;
      dialog.querySelector('.place-page-leaf')?.scrollTo({ top: 0 });
      headingRef.current?.focus({ preventScroll: true });
    } else if (dialog.open) {
      dialog.close();
      const id = openerId.current;
      openerId.current = null;
      if (id) {
        document.querySelector<HTMLElement>(`[data-place-open="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
      }
    }
  }, [place]);

  // Keep it clear of the search slip while the list scrolls behind it.
  useEffect(() => {
    if (!place) return;
    const dialog = dialogRef.current;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => dialog?.style.setProperty('--page-top', `${pageTop()}px`));
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [place]);

  // Share copies the place's own address (no search words or filters), and
  // says so for a moment. Kept per place, so another page starts fresh.
  const [copiedFor, setCopiedFor] = useState<string | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(copiedTimer.current), []);
  const share = async () => {
    if (!place) return;
    const url = `${window.location.origin}${window.location.pathname}#${encodeURIComponent(place.id)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // No clipboard access (an older browser, or not allowed): the old way,
      // from a hidden box inside the page so the open dialog keeps focus.
      const box = document.createElement('textarea');
      box.value = url;
      box.setAttribute('readonly', '');
      box.className = 'visually-hidden';
      dialogRef.current?.append(box);
      box.select();
      document.execCommand('copy');
      box.remove();
    }
    setCopiedFor(place.id);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopiedFor(null), 2500);
  };

  const where = place ? placeWhere(place, showRegion) : '';
  const details = place ? placeDetails(place) : [];
  const region = folio ?? place?.region?.name;

  return (
    <dialog
      ref={dialogRef}
      className="place-page"
      aria-labelledby="place-page-name"
      style={place ? kindStyle(place.kind) : undefined}
      onClose={onClose}
      onClick={(event) => {
        // A click on the dim area beside the page closes it.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {/* The tab sits outside the scrolling leaf, so the leaf can't clip it. */}
      {place && (
        <span className="place-page-tab" aria-hidden="true">
          {kindLabel(place.kind)}
        </span>
      )}
      {place && (
        <article className={`place-page-leaf${place.closed ? ' is-closed' : ''}`}>
          <div className="place-page-head">
            <span className="place-page-running">The Book Map{region && <> &middot; {region}</>}</span>
            <button type="button" className="place-page-close" onClick={onClose}>
              <span aria-hidden="true">&times;</span>
              <span className="visually-hidden">Close</span>
            </button>
          </div>

          <h2 id="place-page-name" ref={headingRef} tabIndex={-1} className="place-page-name">
            {place.name}
          </h2>
          <p className="place-page-fleuron" aria-hidden="true">
            &#x2766;
          </p>
          <p className="place-page-kind">{[kindLabel(place.kind), where].filter(Boolean).join(' · ')}</p>
          {details.length > 0 && <p className="place-page-details">{details.join(' · ')}</p>}
          {(place.myClub || place.closed || place.pick || place.recentlyChecked) && (
            <div className="bookmark-marks place-page-marks">
              {place.myClub && <span className="status-stamp place-stamp">My club</span>}
              {place.closed && (
                <span className="status-stamp status-stamp--muted place-stamp">
                  {place.status === 'moved' ? 'Moved' : 'Closed'}
                </span>
              )}
              {place.pick && !place.closed && <span className="place-pick">Librarian&rsquo;s pick</span>}
              {place.recentlyChecked && <span className="place-page-checked">Recently checked</span>}
            </div>
          )}

          {place.note && <p className="place-page-note">{place.note}</p>}
          {place.goodFor.length > 0 && (
            <p className="place-page-line">
              <span className="bookmark-smallcaps">Good for</span> {place.goodFor.join(', ')}
            </p>
          )}
          {place.movedTo && (
            <p className="place-page-line">
              <span className="bookmark-smallcaps">Now at</span> {place.movedTo}
            </p>
          )}

          <p className="place-page-links">
            {place.mapsUrl && !place.closed && (
              <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer">
                Open in Maps<span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            )}
            {place.link && (
              <a href={place.link} target="_blank" rel="noopener noreferrer">
                {place.kind === 'club' ? 'Join' : 'Website'}
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            )}
            {place.instagram && (
              <a href={`https://www.instagram.com/${place.instagram}/`} target="_blank" rel="noopener noreferrer">
                @{place.instagram}
                <span className="visually-hidden"> on Instagram (opens in a new tab)</span>
              </a>
            )}
            <button type="button" className="place-page-share" onClick={share}>
              Share
            </button>
            <span className="place-page-copied" aria-live="polite">
              {copiedFor === place.id && 'Link copied'}
            </span>
            <FixLink place={place} />
          </p>

          {pageNumber !== undefined && (
            <p className="place-page-folio" aria-hidden="true">
              &mdash; {pageNumber} &mdash;
            </p>
          )}
        </article>
      )}
    </dialog>
  );
}
