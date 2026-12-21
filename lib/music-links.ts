/**
 * Which service a playlist link belongs to (for "Open in …" and the label
 * on the record), and the address of that service's own player for it.
 * A link from anywhere else returns null and is simply linked to.
 */

export type MusicService = 'Spotify' | 'Apple Music';

/**
 * The services whose player may play inside the Music room's pop-up. Each
 * needs its player's host in frame-src in next.config.js too, or the
 * browser blocks it. Spotify is left out for now: its records just link out.
 */
export const PLAYABLE: readonly MusicService[] = ['Apple Music'];

export type MusicLink = {
  service: MusicService;
  /** The service's embeddable player for this link, or null if the link isn't one it can play. */
  embed: string | null;
  /** One song (a small player) or a list: a playlist or album (a tall one). */
  kind: 'song' | 'list';
};

const SPOTIFY_KINDS = new Set(['playlist', 'album', 'track', 'artist', 'show', 'episode']);

/** A song's 30-second preview, from Apple's free lookup. */
export type Preview = { title: string; artist: string; audio: string };

/**
 * An Apple Music song link's country and song number:
 * music.apple.com/in/song/<name>/<id>, or an album link with ?i=<id>.
 */
export function appleSong(url: string): { country: string; id: string } | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.hostname !== 'music.apple.com') return null;
  const [country, kind, , id] = u.pathname.split('/').filter(Boolean);
  const song = kind === 'song' ? id : kind === 'album' ? u.searchParams.get('i') : null;
  return country && song && /^\d+$/.test(song) ? { country, id: song } : null;
}

type LookupResult = { trackId?: number; trackName?: string; artistName?: string; previewUrl?: string };

/**
 * Previews for song links, keyed by link, through Apple's free iTunes
 * lookup (no key; one call per country, cached for a day). Run on the
 * server: only song numbers are sent, nothing about visitors. A link Apple
 * doesn't know, or a failed call, is simply left out.
 */
export async function songPreviews(urls: string[]): Promise<Record<string, Preview>> {
  const songs = urls.flatMap((url) => {
    const song = appleSong(url);
    return song ? [{ url, ...song }] : [];
  });
  const countries = [...new Set(songs.map((s) => s.country))];
  const found = new Map<string, Preview>();

  await Promise.all(
    countries.map(async (country) => {
      const ids = [...new Set(songs.filter((s) => s.country === country).map((s) => s.id))];
      try {
        const res = await fetch(
          `https://itunes.apple.com/lookup?id=${ids.join(',')}&country=${encodeURIComponent(country)}&entity=song`,
          { next: { revalidate: 86400 } },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { results?: LookupResult[] };
        for (const r of data.results ?? []) {
          if (r.trackId && r.previewUrl && r.trackName) {
            found.set(`${country}:${r.trackId}`, {
              title: r.trackName,
              artist: r.artistName ?? '',
              audio: r.previewUrl,
            });
          }
        }
      } catch (err) {
        console.error(`Apple song lookup failed (${country}):`, err);
      }
    }),
  );

  return Object.fromEntries(
    songs.flatMap((s) => {
      const preview = found.get(`${s.country}:${s.id}`);
      return preview ? [[s.url, preview]] : [];
    }),
  );
}

export function musicLink(url: string): MusicLink | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }

  // open.spotify.com/playlist/<id>, sometimes with /intl-xx/ first.
  if (u.hostname === 'open.spotify.com') {
    const [kind, id] = u.pathname.split('/').filter((p) => p && !p.startsWith('intl-'));
    const playable = Boolean(kind && id && SPOTIFY_KINDS.has(kind));
    return {
      service: 'Spotify',
      embed: playable ? `https://open.spotify.com/embed/${kind}/${id}` : null,
      kind: kind === 'track' || kind === 'episode' ? 'song' : 'list',
    };
  }

  // music.apple.com/<country>/playlist/<name>/<id>: the same path on the
  // embed host. Tracking bits after the ? are dropped, except ?i=<song>,
  // which picks one song out of an album link.
  if (u.hostname === 'music.apple.com') {
    const song = u.searchParams.get('i');
    const isSong = Boolean(song) || u.pathname.split('/')[2] === 'song';
    return {
      service: 'Apple Music',
      embed: `https://embed.music.apple.com${u.pathname}${song ? `?i=${encodeURIComponent(song)}` : ''}`,
      kind: isSong ? 'song' : 'list',
    };
  }

  return null;
}
