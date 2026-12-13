import {
  WINGS,
  authorDrill,
  booksInDecade,
  booksInLength,
  bubbles,
  bubblesWith,
  commentary,
  crowd,
  crowdAverage,
  decades,
  familyGenres,
  figures,
  filterBooks,
  genreMix,
  lengths,
  liveLines,
  longestBooks,
  mostlyGenre,
  oldestAndNewest,
  overlay,
  selectionLabel,
  seriesDrill,
  slimmest,
  storyFamilies,
  storyGenres,
  topAuthors,
  topSeries,
  wheel,
  type AuthorDrill,
  type BookPoint,
  type Bubble,
  type Column,
  type Commentary,
  type Figures,
  type MixRow,
  type OverlayRow,
  type Ranked,
  type Selection,
  type SeriesDrill,
  type StoryBook,
  type Wheel,
  type Wing,
} from './story';

/**
 * What /story draws, as plain data: the shelf-wide part (StoryBase) and the
 * part a selection decides (StoryView), drill-downs included. The page draws
 * only from these, never from the book list itself, so it doesn't matter
 * where they were worked out: in the browser from the list, or on the
 * server, sent to the browser as JSON. Everything here is built from the
 * counting functions in lib/story.ts, so the numbers are the same either way.
 */

/** A book shown as a card: the oldest, newest, longest and slimmest. */
export type CardBook = Pick<StoryBook, 'title' | 'slug' | 'author' | 'coverUrl' | 'bookId' | 'tags'>;

/** A bar in a length drill-down. */
export type LongBook = { title: string; slug: string; author: string; pages: number };

/** The wheel for the whole shelf (`all`) and opened out into a wing. */
export type WheelSet = { all: Wheel } & Partial<Record<Wing, Wheel>>;

/** The part of the story that's the same whatever is selected. */
export type StoryBase = {
  /** Every genre and family with its book count, for the filter. */
  genres: { tag: string; count: number }[];
  families: { name: string; count: number }[];
  /** The wheel for the whole shelf and opened into each wing. */
  wheels: Required<WheelSet>;
  /** The biggest genres' bubbles. */
  bubbles: Bubble[];
  /** The whole shelf's histograms, which a selection is drawn against. */
  decades: { rows: Column[]; noYear: number };
  lengths: { rows: Column[]; noPages: number };
  /** One paragraph per chapter about the whole shelf. */
  text: Commentary;
};

/** A decade bar, opened. */
export type DecadeDrill = {
  label: string;
  books: number;
  medianPages?: number;
  average?: number;
  mostly?: string;
  /** Without a selected genre: what the decade leans towards. */
  mix: MixRow[];
  /** Inside a selected genre, where a genre mix would only compare co-tags: who wrote the decade's books. */
  writers: Ranked[];
};

/** A length bar, opened. */
export type LengthDrill = {
  label: string;
  books: number;
  average?: number;
  mostly?: string;
  /** Its ten longest books, longest first. */
  longest: LongBook[];
};

/** The part of the story a selection decides. */
export type StoryView = {
  /** Which selection this is for (selectionKey). */
  key: string;
  /** The selection's name; absent for the whole shelf. */
  label?: string;
  figures: Figures;
  /** One sentence per chapter on the selection; null for the whole shelf. */
  lines: ReturnType<typeof liveLines> | null;
  /** The selection's genres (one genre, or a family's), for the highlights. */
  selectionGenres: string[];
  /** The bubbles, plus the selection's genres when they aren't among them. */
  bubbles: { rows: Bubble[]; added: string[]; unplaced: string[] };
  crowd: ReturnType<typeof crowd>;
  authors: ReturnType<typeof topAuthors>;
  series: ReturnType<typeof topSeries>;
  /** What the drill-downs compare against: the crowd average of what's shown. */
  baseline?: number;
  decades: { rows: OverlayRow[]; noYear: number };
  lengths: { rows: OverlayRow[]; noPages: number };
  oldest?: { book: CardBook; year: number };
  /** Only when it's a different book from the oldest. */
  newest?: { book: CardBook; year: number };
  longest?: { book: CardBook; pages: number };
  /** Only when it's a different book from the longest. */
  slimmest?: { book: CardBook; pages: number };
  /** A selected genre's own wheels (it keeps a slice even when small); absent otherwise. */
  wheels?: WheelSet;
  /** Every drill-down the view offers, worked out ahead so opening one never waits. */
  drills: {
    /** The top authors' and series' (as in `authors.rows` and `series.rows`). */
    authors: (AuthorDrill & { label: string })[];
    series: (SeriesDrill & { label: string })[];
    /** Every decade and length bar with books in the selection. */
    decades: DecadeDrill[];
    lengths: LengthDrill[];
  };
};

/** A genre's books as dots (what a bubble opens into), and how many couldn't be placed. */
export type GenrePoints = { points: BookPoint[]; left: number };

/** A selection as a short string: '' (the whole shelf), `wing:…`, `family:…` or `genre:…`. */
export function selectionKey(selection: Selection): string {
  if (!selection) return '';
  if (selection.kind === 'genre') return `genre:${selection.genre}`;
  if (selection.kind === 'family') return `family:${selection.family}`;
  return `wing:${selection.wing}`;
}

/**
 * A selection from its key, or undefined when the key isn't one (a wing
 * other than the two, an empty name). Whether the genre or family exists
 * is isKnownSelection's question.
 */
export function parseSelectionKey(key: string): Selection | undefined {
  if (key === '') return null;
  const at = key.indexOf(':');
  const kind = key.slice(0, at);
  const name = key.slice(at + 1);
  if (at < 0 || name === '') return undefined;
  if (kind === 'wing') return WINGS.includes(name as Wing) ? { kind: 'wing', wing: name as Wing } : undefined;
  if (kind === 'family') return { kind: 'family', family: name };
  if (kind === 'genre') return { kind: 'genre', genre: name };
  return undefined;
}

/** The whole shelf, a wing, or a genre or family that's on the shelves. */
export function isKnownSelection(selection: Selection, base: StoryBase): boolean {
  if (!selection || selection.kind === 'wing') return true;
  if (selection.kind === 'family') return base.families.some((f) => f.name === selection.family);
  return base.genres.some((g) => g.tag === selection.genre);
}

/**
 * A short fingerprint of the book list (every id and when it was last
 * edited) and of the code (`build`, the deployment), e.g. "jn-1x2y3z". It
 * changes whenever a book is added, edited or removed, or the site is
 * deployed, so a view fetched under one version never needs to change.
 */
export function storyVersion(list: { id: string; editedAt?: number }[], build = ''): string {
  // FNV-1a (32-bit): fast and plenty for telling two lists apart.
  let hash = 0x811c9dc5;
  const add = (text: string) => {
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
  };
  const byId = [...list].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const b of byId) add(`${b.id}:${b.editedAt ?? 0};`);
  add(build);
  return `${list.length.toString(36)}-${(hash >>> 0).toString(36)}`;
}

function toCard(b: StoryBook): CardBook {
  const card: CardBook = { title: b.title, slug: b.slug, author: b.author, coverUrl: b.coverUrl, tags: b.tags };
  if (b.bookId !== undefined) card.bookId = b.bookId;
  return card;
}

const toLong = (b: StoryBook & { pages: number }): LongBook => ({
  title: b.title,
  slug: b.slug,
  author: b.author,
  pages: b.pages,
});

/** The shelf-wide part of the story. */
export function storyBase(books: StoryBook[]): StoryBase {
  return {
    genres: storyGenres(books),
    families: storyFamilies(books),
    wheels: { all: wheel(books), fiction: wheel(books, 'fiction'), 'non-fiction': wheel(books, 'non-fiction') },
    bubbles: bubbles(books),
    decades: decades(books),
    lengths: lengths(books),
    text: commentary(books),
  };
}

/** Everything a selection decides, from the whole shelf's books and its base. */
export function storyView(books: StoryBook[], selection: Selection, base: StoryBase): StoryView {
  const chosen = filterBooks(books, selection);
  const selectedGenre = selection?.kind === 'genre' ? selection.genre : undefined;
  // 4. How the genres compare: the whole shelf's biggest genres, plus the
  // selection's genres (one genre, or a family's) when they aren't among
  // them, so what's selected always shows.
  const selectionGenres = selectedGenre
    ? [selectedGenre]
    : selection?.kind === 'family'
      ? Array.from(familyGenres(selection.family))
      : [];
  const authors = topAuthors(chosen);
  const series = topSeries(chosen);
  // 6. When, and 7. How long: the selection's bins over the shelf's.
  const chosenDecades = decades(chosen);
  const chosenLengths = lengths(chosen);
  const { oldest, newest } = oldestAndNewest(chosen);
  const lead = longestBooks(chosen, 1)[0];
  const slim = slimmest(chosen);

  // A selected genre keeps a slice of its own even when it's small enough to
  // be folded into its family's "+N more": the whole wheel, and each wing it
  // has books in, opened out.
  let wheels: WheelSet | undefined;
  if (selectedGenre) {
    wheels = { all: wheel(books, null, selectedGenre) };
    for (const w of WINGS) {
      if (base.wheels.all.rows.some((r) => r.wing === w && r.genre === selectedGenre)) {
        wheels[w] = wheel(books, w, selectedGenre);
      }
    }
  }

  return {
    key: selectionKey(selection),
    label: selection ? selectionLabel(selection) : undefined,
    figures: figures(chosen),
    // The live lines speak for a selection; with none, the commentary covers it.
    lines: selection ? liveLines(chosen, selection) : null,
    selectionGenres,
    bubbles: bubblesWith(books, base.bubbles, selectionGenres),
    crowd: crowd(chosen),
    authors,
    series,
    baseline: crowdAverage(chosen),
    decades: {
      rows: overlay(base.decades.rows, selection ? chosenDecades.rows : undefined),
      noYear: chosenDecades.noYear,
    },
    lengths: {
      rows: overlay(base.lengths.rows, selection ? chosenLengths.rows : undefined),
      noPages: chosenLengths.noPages,
    },
    oldest: oldest && { book: toCard(oldest.book), year: oldest.year },
    newest: newest && newest.book !== oldest?.book ? { book: toCard(newest.book), year: newest.year } : undefined,
    longest: lead && { book: toCard(lead), pages: lead.pages },
    slimmest: slim && slim !== lead ? { book: toCard(slim), pages: slim.pages } : undefined,
    wheels,
    drills: {
      authors: authors.rows.map((r) => ({ label: r.label, ...authorDrill(chosen, r.label) })),
      series: series.rows.map((r) => ({ label: r.label, ...seriesDrill(chosen, r.label) })),
      decades: chosenDecades.rows
        .filter((r) => r.count > 0)
        .map((r): DecadeDrill => {
          const here = booksInDecade(chosen, r.label);
          return {
            label: r.label,
            books: here.length,
            medianPages: figures(here).medianPages,
            average: crowdAverage(here),
            mostly: mostlyGenre(here, selectedGenre),
            mix: selectedGenre ? [] : genreMix(here, chosen),
            writers: selectedGenre ? topAuthors(here, 10).rows : [],
          };
        }),
      lengths: chosenLengths.rows
        .filter((r) => r.count > 0)
        .map((r): LengthDrill => {
          const here = booksInLength(chosen, r.label);
          return {
            label: r.label,
            books: here.length,
            average: crowdAverage(here),
            mostly: mostlyGenre(here, selectedGenre),
            longest: longestBooks(here, 10).map(toLong),
          };
        }),
    },
  };
}
