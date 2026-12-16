'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import SiteImage from '@/components/SiteImage';
import { PIN_SPOTS, type MapPin } from '@/lib/home-map';
import { PAINTINGS } from '@/lib/paintings';

/**
 * The home page's Book Map: an old map of India with a pin at each city,
 * dropped in one after another as the map scrolls into view. Each pin
 * opens that city's map. Without JavaScript, or with reduced motion, the
 * pins are simply there.
 */
export function HomeMap({ pins }: { pins: MapPin[] }) {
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

  const map = PAINTINGS.homeMap;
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
      <svg className="map-pin-head" viewBox="0 0 24 34" aria-hidden="true">
        <path d="M12 33C12 33 2 19.5 2 11.5a10 10 0 0 1 20 0C22 19.5 12 33 12 33z" />
        <circle cx="12" cy="11.5" r="3.8" />
      </svg>
      <span className="map-pin-tag" aria-hidden="true">
        {pin.name}
        {pin.count !== null && <span className="map-pin-count"> · {pin.count}</span>}
      </span>
    </Link>
  );
}
