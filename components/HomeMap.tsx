'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import SiteImage from '@/components/SiteImage';
import { PIN_SPOTS, type MapPin } from '@/lib/home-map';
import type { Painting } from '@/lib/paintings';

/**
 * The home page's Book Map: an old map of India with each city marked by
 * hand in the librarian's rust ink, a ring round it and its name written
 * beside, as if circled on the paper. The rings draw themselves one after
 * another as the map scrolls into view, then the names appear. Each mark
 * opens that city's map. Without JavaScript, or with reduced motion, the
 * marks are simply there. `map` is PAINTINGS.homeMap, passed in by the
 * home page so the paintings table stays on the server.
 */
export function HomeMap({ map, pins }: { map: Painting | null; pins: MapPin[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    // Hidden only once we know they'll be shown.
    const arm = window.requestAnimationFrame(() => setArmed(true));
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(arm);
    };
  }, []);

  if (!map) return null;
  const placed = pins.filter((p) => PIN_SPOTS[p.slug]);

  return (
    <figure className="home-old-map" style={{ '--ar': map.width / map.height } as CSSProperties}>
      <div ref={ref} className="home-old-map-frame" data-armed={armed || undefined} data-shown={shown || undefined}>
        <SiteImage
          src={map.src}
          alt={map.alt}
          width={map.width}
          height={map.height}
          sizes="(max-width: 760px) 100vw, 60rem"
        />
        {placed.map((p, i) => (
          <Pin key={p.slug} pin={p} index={i} />
        ))}
      </div>
      {/* Each city's link already says where it goes, so this is for the eye only. */}
      {placed.length > 0 && (
        <p className="home-old-map-hint" aria-hidden="true">
          Pick a circled city to see its bookshops, libraries and clubs.
        </p>
      )}
      <figcaption className="museum-label">
        <cite>{map.title}</cite>
        <span>
          {map.artist}, {map.year}
        </span>
        {map.sourceUrl && (
          <a href={map.sourceUrl} target="_blank" rel="noopener noreferrer">
            Source
          </a>
        )}
      </figcaption>
    </figure>
  );
}

function Pin({ pin, index }: { pin: MapPin; index: number }) {
  const spot = PIN_SPOTS[pin.slug];
  const style = { left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, '--i': index } as CSSProperties;
  const places = pin.count === null ? null : `${pin.count} ${pin.count === 1 ? 'place' : 'places'}`;

  return (
    <Link
      href={`/map/${pin.slug}`}
      className="map-pin"
      data-side={spot.side === 'left' ? 'left' : undefined}
      style={style}
      aria-label={places ? `${pin.name}: ${places} on The Book Map` : `${pin.name} on The Book Map`}
    >
      {/* A pen ring, a little uneven, overrunning where it closes. */}
      <svg className="map-pin-ring" viewBox="0 0 40 32" aria-hidden="true">
        <path
          pathLength={1}
          d="M29 7.5C36 11 36.5 22 26 25.6C16.5 28.8 4.6 25.4 4.4 16.8C4.2 8.6 13.4 4.6 21.6 5C27.2 5.3 31.4 7.6 33.6 10.8"
        />
        <circle cx="20" cy="16" r="1.7" />
      </svg>
      <span className="map-pin-tag" aria-hidden="true">
        <span className="map-pin-name">{pin.name}</span>
        {places && <span className="map-pin-count">{places}</span>}
      </span>
    </Link>
  );
}
