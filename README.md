# Bibliophagist Library

Website for a small lending library: a searchable book catalog, the story
of its shelves told in charts, and (coming) loan tracking — which books are on the shelf and which
are out on loan.

Started as a copy of The Saturday Book Community site (`tsbc_website`), with
its events, initiatives, team and merch sections removed. The visual design
is still TSBC's card-catalog theme, pending a redesign.

Live at <https://bibliophagist-library.vercel.app>

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Sanity CMS ·
Chart.js · Vercel · Neon · Typesense on Northflank

---

## How the pieces fit together

| Service | Role | Hosted on |
| --- | --- | --- |
| **Next.js app** | The website itself | Vercel |
| **Sanity** | Source of truth for books. The Studio (editing UI) is its own repo, `library_dataset/`, next to this one | Sanity's cloud (free tier) |
| **Typesense** | Search index for the catalog (production only); a copy it can always rebuild from Sanity | Northflank (a second service in the TSBC account's free project) |

### Search: Typesense, with Sanity as the fallback

All catalog search goes through one function, `searchBooks` in
`lib/search/index.ts`:

- **Typesense** (`lib/typesense/search.ts`), when `TYPESENSE_HOST` and
  `TYPESENSE_SEARCH_KEY` are set: **Vercel production only**. It searches
  the `books` alias with the search-only key: title > author (and
  co-authors) > series > genres > genre families, with typo tolerance;
  genres as whole words ("fiction" doesn't find Non-Fiction); ISBNs exactly.
- **The Sanity search** (`lib/search/sanity.ts`) answers instead when
  Typesense isn't set up (previews, laptops), **or when it takes longer than
  about 1.5 seconds, fails, or is empty** (rebuilding after a restart). It
  works from the one cached list of every book (`getAllBooks`) and gives the
  same filters, sorts and response shape, so the catalog looks the same
  whichever one answered.

Sanity holds the real data; Typesense holds a searchable *copy*. If they
ever disagree, Sanity wins: Typesense can always be rebuilt.

The rest of the site (home page, genre pages, book pages' list, sitemap,
random book, `/story`, `/account`, the desk) never asks Typesense: it reads
the same cached list, refreshed when you publish (the webhook) or daily.

### Keeping Typesense in sync

There are **three** sync paths, deliberately:

1. **Start-up full rebuild** (`typesense/docker-entrypoint.sh`). On every
   start it sets up the search-only key (from `TYPESENSE_SEARCH_KEY`, via
   `scripts/typesense/ensure-search-key.mjs`). The service has **no disk**
   for now, so every start finds no index and rebuilds it from Sanity;
   meanwhile the site falls back to the Sanity search. If a disk is ever
   mounted at `/data`, the index survives restarts and the rebuild runs
   about once a day, in the background.
2. **Webhook, one book at a time** (`app/api/sanity-webhook/route.ts`).
   On publish or delete it refreshes the `books` cache tag and, with the
   admin key, upserts or deletes that one book through the `books` alias.
3. **Manual full resync** (`npm run sync:typesense`), from your laptop
   against production, only when you mean to (e.g. after editing
   `lib/genres/families.ts`, which the webhook doesn't pick up).

Both full rebuilds (1 and 3) build a **fresh collection** (`books_<time>`),
fill it, then point the `books` alias at it in one step and drop the old
one: deleted books disappear, schema changes apply, and nobody searches a
half-built index. If Sanity returns no books, or nothing imports, the alias
stays where it was. The sync reads the genre families and series tidying
straight from the site's TypeScript (`lib/genres/families.ts`,
`lib/search/catalog-facets.ts`), which needs **Node 22.18+**.

**Watching it:** the morning run checks Typesense answers and holds as many
books as Sanity (`lib/typesense/health.ts`); a problem is one line in the
librarian's digest. `/api/health` reports it too.

### The catalog

`/catalog` is the most involved page in the project.

- **All state lives in the URL** — query, filters, sort, page. Every view is
  shareable, bookmarkable, and survives a refresh, and the back button steps
  through it. `hooks/useCatalogUrl.ts` owns this.
- **Updates use the native History API**, not `router.push`. The App Router
  has no shallow-routing option, so `router.push`/`replace` trigger a server
  round trip that re-renders the page and runs the search — meaning every
  click cost two searches. Next patches `pushState`/`replaceState` so
  `useSearchParams` still sees the change.
- **Filters are tags, series and year bands.** Tags double as
  collections/genres (Fiction, Non-Fiction, Indian Authors, …). Several
  selected values of one filter are OR'd; different filters are AND'd.
  Years use the **first-published year**, falling back to the edition year
  (as `/story` does).
- **Sorts:** Best match (recently added first when nothing is typed or filtered; A–Z with filters only) · Recently added ·
  Highest rated on Goodreads · Newest first · Oldest first.
- **Filter options are disjunctive.** Each filter's options reflect every
  *other* active filter but ignore its own — so selecting one tag never
  hides another (which would break multi-select), while selecting a year band
  does narrow the tags on offer. Options with no results disappear. The
  Sanity backend computes this in memory; the Typesense one with a single
  `multi_search` (results query plus one facet-only query per active filter).
- **Year bands are hardcoded** in `lib/search/catalog-facets.ts`. An
  earlier design derived them from the data, but boundaries computed from
  counts move as you filter, so options changed shape mid-click.
- **Search highlighting** comes back as a list of matched tokens per field,
  wrapped in React — never pre-marked HTML — so nothing from the dataset is
  ever injected as markup.
- **Client components import only `lib/search/types.ts` and
  `lib/search/catalog-facets.ts`.** `lib/search/index.ts` pulls in the server
  backends.

### Rendering and caching

- `/catalog` is **dynamic** — it reads `searchParams`, so it renders on every
  request. Its first paint is server-rendered from the search, then
  `CatalogBrowser` takes over client-side. Plain views (no typed text) keep
  their first search for 12 hours under the `books` tag, and the search API
  lets Vercel's cache reuse plain-view answers for 10 minutes (a publish
  can't clear that one; it just expires).
- Pages that read books are tagged `books` (check `x-next-cache-tags` in a
  built page's `.meta` file), so the publish webhook refreshes them at once.
  Book pages, genre pages and the genre list use `revalidate = 86400` only as
  a backstop; their data throws on a Sanity error, so a failed rebuild keeps
  the last good page (and a build fails rather than publish a wrong one). Other pages use ISR with `export const revalidate = 60`: the
  refresh happens on the *next* visit after 60s, so on a quiet day an edit
  that no tag covers may take longer than a minute to show up.
- Book detail pages are prerendered at build time via
  `generateStaticParams`: the 1,000 most recently added (today, every book),
  so deploys stay quick however big the library grows. The rest render on
  their first visit and are cached from then on.
- The shared list of every book (`getAllBooks`, `lib/search/sanity.ts`) is
  cached in chunks of 2,000 books, each starting after the last id of the one
  before. Next won't cache an entry over 2 MB (it skips it in production and
  throws in dev), and one list would pass that at about 5,000 books. Under
  2,000 books it's one chunk and one query.
- Who's signed in is worked out in the browser, so every public page stays
  cached for everyone. The login cookie can't be read by pages, so a second
  cookie, `library-signed-in` (a random value, `lib/auth/hint.ts`), says
  "signed in on this browser". Without it, the header and book pages show
  "Sign in" at once and load no sign-in code; with it, the header asks
  `/api/me` (name, librarian or not) and book pages ask `/api/availability`.
  It's never trusted: every page and action checks the real login. `proxy.ts`
  sets it on `/account` and `/desk`, `/api/me` renews or clears it, and
  signing out clears it. The sign-in code itself loads only on `/signin`,
  `/account` and `/desk`.
- The Librarian rooms (Writings, Featured, Saved, Music) cache their Sanity
  content under the `content` tag for an hour. Publishing a heading,
  subheading or entry refreshes them through the webhook. If Sanity can't be
  reached, a room shows an honest "… to come." line; there is no hardcoded
  fallback.

### The Story of the Shelves: counted on the server

`/story` retells the whole library for any wing, family or genre: figures,
written lines, a wheel, bubbles, histograms, and about 40 drill-downs per
selection (an author's career, a series' arc, a decade's genre mix, a length
bar's longest books). It used to send every book to the browser and count
there. Instant, but the download grew with every book (36 KB compressed at
667 books, heading for about 270 KB at 5,000) and phones redid all the
counting on each visit. Now the server counts, and the page fetches one
selection at a time, without giving up the instant feel:

- **One function makes a view.** `storyView(books, selection, base)`
  (`lib/story-view.ts`) returns everything the page draws for a selection,
  drill-downs included, so opening one never waits on the network.
  `storyBase()` holds what no selection changes. Both are built from the
  counting functions in `lib/story.ts`. The move was checked with a script
  that compared the old in-page numbers with `storyView()` across all 60
  selections of the real catalog: 3,081 checks, no differences.
- **Versioned addresses instead of cache-clearing.** The page carries a
  fingerprint of the book list (every id and edit time, plus the deployment:
  `storyVersion()`). Views are fetched as
  `/api/story/view?s=genre:<name>&v=<version>`. A publish changes the
  version, so the page asks for new addresses, and an address's answer never
  changes. That lets Vercel's edge keep it for a year and the browser for an
  hour, with nothing to purge. A request with an old version is answered with
  today's numbers but not cached under the old address.
- **Fetching ahead.** Pointing at (or touching) a wheel slice fetches its view,
  and a bubble its dots. The wings' views load when the browser is idle.
  Answers are kept for the visit (`app/story/useStoryView.ts`), so going
  back is instant. A request the visitor clicked past isn't cancelled: its
  answer is kept for if they come back.
- **Nothing goes blank.** The current view stays on screen until the next
  arrives. "Loading …" shows only after 150 ms, and a failed fetch offers
  "Try again". The page arrives with the whole shelf's view, so the first
  drill-downs need no fetch at all.
- **Only real selections are cached.** `parseSelectionKey()` rejects
  malformed keys (400). A genre or family that isn't on the shelves is
  answered (no books, as a `?genre=` link to one has always shown) but never
  cached, so made-up addresses can't fill the cache.
- **The one list that grows,** a genre's books as dots in the bubble chart,
  has its own route (`/api/story/genre-books`), fetched only when wanted.

Measured on the 667-book export: the page's data fell from 36.2 KB to
17.7 KB compressed, and stays about that size as the library grows (it holds
genres, wheels and top-10s, not books). A click fetches 4.1 KB (typical) to
14.2 KB. The trade-off: the first click on a selection after a publish or a
deploy waits for the server, once per region (about 0.1–0.3 s, longer if the
function has to start up); fetching ahead and the loading line hide most of
it. There's deliberately no standing warning for visitors: the loading line
covers it, and a warning would make the page feel slower than it is. If those
first clicks ever feel slow, the fix is noted in the backlog (warm the views
after a publish). On the server, `getStoryData()` (`lib/story-server.ts`)
works out the base once per version per instance, so a view request only
counts its own selection.

### The literary clock

The time, told in quotes from books: a strip under the header on most
pages (not home, the desk, account, sign-in or the Story), and a page of a
book in the home page's clock section. Its code is self-contained in
`components/literary-clock/` (it imports nothing else from the site, so it
can move to its own repo); its styles are the "Literary clock" blocks in
`app/globals.css`.

- **The data:** `lib/quotes/quotes.json`, about 5,000 quotes merged from
  three open collections (credited on `/sources`, CC BY-NC-SA 4.0) by
  `bibliophagist_library/tools/build_quotes.mjs` (see `tools/README.md`).
  The 1,411 from Tick Tock Quotes start verified; the rest start "new"
  and show only once verified. `lib/quotes/decisions.json` holds verify/hide decisions by quote
  id, so re-running the converter keeps them; `lib/quotes/added.json` holds
  quotes you added. All are read at build time: a change needs a deploy.
- **Reviewing:** `/desk/quotes`, a desk page that exists only under
  `npm run dev` (it writes those two files; on the live site it's a 404).
  One hour at a time, one quote at a time: V verify, H hide, U undo, ← →
  move, bulk verify by source or author, and a form to add a quote. Then
  commit the files.
- **Delivery:** `/api/quotes/[hour]` turns them into 24 static files, about
  8 KB each compressed, served from the CDN with no function calls and
  cached by the browser for a day. Nothing is fetched until the clock is
  near the screen; then one file per hour (the home page also fetches the
  next hour, for its "coming next" line).
- **In the browser:** local time; the quote changes at the minute by the
  real clock, hidden tabs do nothing and catch up when shown. Each visit
  picks its own quote per minute (a seed in `sessionStorage`) and keeps it
  across pages; an empty minute shows the nearest earlier quote. The strip
  types the quote in (never more than 20 s) and opens a card with the whole
  quote on a click; the home page settles each minute's words onto the page.

---

## Routes

| Route | Notes |
| --- | --- |
| `/` | The vision: painting, intro with the live book count, the quotes clock (the literary clock as a page; see "The literary clock" above), the two doors ("Which way in?": a secret bookcase to the catalog, a castle door to the librarian), the Book Map (d'Anville's 1752 map of India with a pin per city; to add a city, put its spot in `lib/home-map.ts`), the librarian's desk shelf |
| `/browse` | Every way into the library: how to borrow, search, genres, Librarian's Picks, the story of the shelves |
| `/catalog` | Searchable, filterable catalog, with a genre shelf that filters in place |
| `/catalog/[slug]` | Book detail |
| `/catalog/genres` | All genres (tags), drawn as a floor plan of the library: rooms of families, the Hall (both sides), the balcony, the returns cart |
| `/catalog/genres/[slug]` | One genre: its catalogue card (facts, See also), picks and books (sortable). ISR, static params from the tags |
| `/catalog/random` | Redirects to a random book. Always dynamic |
| `/borrow` | How to borrow, the rules, the rights of the reader |
| `/account` | A member's card and tabs: Books · Wishlist · Waitlist · Payments · Details (+ Map for keepers). The wishlist (books saved from their pages, up to 50, `lib/wishlist.ts`) offers Request it now or Join the waitlist, either of which takes the book off; the librarian sees only "On N wishlists" on a book's page. Never cached |
| `/story` | The Story of the Shelves: what the catalog is made of, in chapters with charts. The server draws the whole shelf; `?genre=` / `?family=` / `?wing=` selections are read in the browser, which fetches each selection's view from `/api/story/view` (see "The Story of the Shelves: counted on the server" above). `/ledger` redirects here |
| `/librarian` | The librarian: portrait, bio, and the rooms below |
| `/librarian/writings`, `/featured`, `/saved`, `/music` | The rooms. Lists and intros from Sanity (Heading → Subheading → Entry, `lib/sanity/content.ts`) |
| `/librarian/body-art` | Body art. Text and photos hardcoded in `lib/librarian.ts` |
| `/librarian/the-saturday-book-community` | The book club in brief (how it started, what we run, how to join), linking to the TSBC site. Text and links hardcoded in `lib/librarian.ts` |
| `/about` | Permanent redirect to `/librarian` (`next.config.js`) |
| `/api/books/search` | JSON catalog search (Sanity or Typesense, see above) |
| `/api/sanity-webhook` | On publish/delete: books refresh the search index (+ Typesense sync when configured); room documents refresh the rooms |
| `/api/health` | Sanity reachability check, hit daily by Vercel Cron |
| `/api/quotes/[hour]` | One hour of the literary clock's quotes (`00`–`23`), built as 24 static files at deploy (`lib/quotes/serve.ts`); any other hour is a 404 |

---

## Local setup

Requires **Node 20.9+** for the site, and **Node 22.18+** for `npm run sync:typesense` (it reads TypeScript directly).

```bash
npm install
cp env.local.example .env.local   # then fill it in — see below
npm run dev
```

Without env vars the site still runs: `lib/sanity/queries.ts` falls back to a
small set of placeholder books so a fresh clone renders something, and the
catalog searches those. Leave the Typesense variables empty to use the Sanity search (the normal setup on a laptop).

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint 9 (flat config) |
| `npm run sync:typesense` | Full manual reindex from Sanity into Typesense |

`sync:typesense` uses Node's built-in `--env-file=.env.local` — there's no
`dotenv` dependency, deliberately.

---

## Environment variables

Two separate sets, because two separate services need them.

### The Next.js app (`.env.local`, and Vercel project settings)

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Sanity project. Public, not a secret |
| `NEXT_PUBLIC_SANITY_DATASET` | Usually `production` |
| `SANITY_WEBHOOK_SECRET` | **Secret.** Must match the secret set on the Sanity webhook |
| `TYPESENSE_HOST` | *Production only.* Northflank service hostname (no protocol). Empty = Sanity search |
| `TYPESENSE_PORT` | *Production only.* Usually `443` |
| `TYPESENSE_PROTOCOL` | *Production only.* Usually `https` |
| `TYPESENSE_API_KEY` | *Production only.* **Secret.** The admin key: the webhook's writes and the sync |
| `TYPESENSE_SEARCH_KEY` | *Production only.* **Secret.** The search-only key the catalog uses |

### The Typesense container (Northflank service settings)

| Variable | Purpose |
| --- | --- |
| `TYPESENSE_API_KEY` | Same value as above — this is what creates it |
| `TYPESENSE_SEARCH_KEY` | Same value as above; set up with this value on every start |
| `SANITY_PROJECT_ID` | Falls back to `NEXT_PUBLIC_SANITY_PROJECT_ID` if unset |
| `SANITY_DATASET` | Defaults to `production` |

`TYPESENSE_DATA_DIR` and `TYPESENSE_INTERNAL_PORT` are baked into the
Dockerfile and shouldn't need overriding.

---

## Deployment

### 1. Sanity

The Sanity Studio (the admin UI for books) is its own repo,
`library_dataset/`, a sibling of this one. Vercel never builds it.
**`library_dataset/schemaTypes/` is the only copy of the schemas** — if a
book field changes there, update the GROQ projections in `lib/sanity/`,
`lib/search/sanity.ts`, the webhook and `scripts/typesense/` to match.

```bash
cd ../library_dataset
npm install
npm run dev       # local Studio at http://localhost:3333
npx sanity deploy # publishes to https://bibliophagist-library.sanity.studio
```

Books are added one at a time in Studio, or in bulk from a Goodreads
export: see [Adding books](#adding-books) below.

The `production` dataset must be **public**: the Typesense sync reads it via
the GROQ HTTP API without a token.

### 2. Typesense on Northflank

A second service, `library-typesense`, in the **TSBC account's project**
(the free Sandbox allows one project and two services, so this is the last
free slot). A combined service built from `typesense/Dockerfile`
(Typesense 30.2, Node 24):

- **Build:** Dockerfile from the repository, location
  `/typesense/Dockerfile`, build context `/` (the image needs
  `scripts/typesense/`, `lib/genres/families.ts` and
  `lib/search/catalog-facets.ts`). Northflank's GitHub app needs access to
  this repo, or pushes don't rebuild it.
- **Resources:** 512 MB of memory recommended (Typesense plus the start-up
  rebuild), 1 instance.
- **Port:** `8108`, **HTTP**, **Public**. Its `….code.run` hostname becomes
  `TYPESENSE_HOST`.
- **Runtime variables:** the four container variables above. Not secret
  files, and no project-wide secret group, so TSBC's keys never mix in.
- **No disk.** Typesense on Railway's free plan was considered and archived:
  `bibliophagist_library/prototypes/typesense-on-railway/README.md`.

### 3. Next.js on Vercel

Import the repo, add the env vars from the first table (the Typesense ones
in **Production only**, so previews never touch the live index), deploy. Pushes to the working branch
redeploy automatically.

### 4. The Sanity webhook

In [manage.sanity.io](https://manage.sanity.io) → API → Webhooks:

- **URL:** `https://bibliophagist-library.vercel.app/api/sanity-webhook`
- **Trigger on:** create, update, delete
- **Filter:** `_type in ["book", "heading", "subheading", "entry", "region"]`
- **Projection:** `{_id, _type}`; **Drafts:** off
- **Secret:** same value as `SANITY_WEBHOOK_SECRET` on Vercel

Without the matching secret every call is rejected with a 401, and new or
edited books, rooms and regions only show up on the daily refresh.

---

## Adding books

Every book has a call number (`B001`, `B002`, …): it's both the document
`_id` and `bookId`, the number on cards.

### One or a few: in Studio

In the Studio (`https://bibliophagist-library.sanity.studio`), **Books → +**:

- **Book ID:** the next call number (sort Books by Book ID; add one);
- **Title** (required), **Author**, **Series**, **Pages**, the years;
- **Tags:** the existing spellings exactly (`Literary Fiction`, `Sci-Fi`…);
  a new spelling becomes a new genre;
- **Cover URL**, **Description**, **Notes** (the librarian's slip);
- **Slug:** Generate (required).

**Publish.** The webhook adds it to the site and to Typesense within
seconds.

### In bulk: from a Goodreads export

The importer, `bibliophagist_library/tools/import_books.py`, is kept
outside this repo. Its full guide, with what to check at each step, is
`bibliophagist_library/tools/README.md` ("Loading more books"). In short,
in the **Anaconda Prompt**, from the `bibliophagist_library` folder:

1. **Export:** goodreads.com → My Books → Import and export → **Export
   Library**. Save the CSV in `data/` with the date, e.g.
   `data/goodreads-2027-01-15.csv`. Export the whole library: books already
   in Sanity are skipped (matched by ISBN, or by title and author).
2. **Trial run** (no covers, nothing written to Sanity):
   `python tools/import_books.py --input data/goodreads-2027-01-15.csv --no-covers`.
   It reads Sanity's book list, lists what it skips, and numbers the new
   books from one past the highest call number.
3. **Real run** (finds covers on Open Library; a few minutes):
   `python tools/import_books.py --input data/goodreads-2027-01-15.csv`.
   Read `data/goodreads-2027-01-15-import-log.csv`: books without a cover,
   low-confidence cover matches, tidied titles, and books skipped as
   already in the library.
4. **Import** (from `library_dataset/`):
   `npx sanity dataset import ../data/goodreads-2027-01-15-enriched.ndjson --dataset production`.
   Never add `--replace`: it overwrites books edited in Studio.
5. **Check search:** open `/api/health` (its answer can be up to a minute
   old). If it says `"typesense": "problem"` (Vercel's logs say what), or
   the number under `"typesense"` is lower than `"books"`, restart
   `library-typesense` on Northflank: it rebuilds the index from Sanity as
   it starts.
6. **In Studio:** add tags, any missing covers, and extra copies.

What comes in from Goodreads: title, author, additional authors, ISBN,
publisher, binding, pages, both years, and My Review (as the librarian's
note). Goodreads' Book Id becomes the book's **link** to its Goodreads page
("Find this book →"), never its call number. Not imported: My Rating, the
shelves, dates, and genres, so every new book needs its tags added in
Studio. Series markers in titles ("(Mistborn, #3)") move into the Series
field; format junk ("[Paperback] …") is cut off.

New genre tags show as **Other** on the Story's wheel, and on the returns
cart in the genres index's floor plan, until they're added to a family in
`lib/genres/families.ts`. The plan's rooms (which families share a room)
are the `ROOMS` list in the same file.

---

## Project conventions

Things that look wrong but are deliberate:

- **`hooks/useUrlPage.ts`** — pagination state lives in the URL, not
  `useState`. `setPage` must keep a **stable identity**: components list it in
  effect dependency arrays, and a changing identity re-runs those effects on
  every navigation. The current URL is held in a ref for that reason.
- **`app/layout.tsx`** — `<html>` needs both `suppressHydrationWarning` (a
  blocking script sets `data-theme` before React hydrates) and
  `data-scroll-behavior="smooth"`.
- **`components/ThemeToggle.tsx`** — uses `useEffect` rather than a lazy
  `useState` initializer, with an `eslint-disable`. The not-found and error
  pages don't run the blocking theme script, so the theme needs correcting
  client-side after mount.
- **`hooks/useThemeColors.ts`** — Chart.js draws to canvas and can't read CSS
  variables, so `/story` resolves them in JS and watches `data-theme` with a
  MutationObserver to restyle on theme change.
- **Error boundaries are segment-scoped.** `app/catalog/error.tsx` exists so
  a Typesense or Sanity
  hiccup degrades to a targeted "try again" card, and returns a 5xx rather
  than a 404 — search engines read 404 as permanently gone.
- **Component colocation** — a component used by exactly one route lives next
  to that route's `page.tsx` (e.g. `app/catalog/CatalogBrowser.tsx`), not in
  `components/`.
- **Image domains** — covers come from `cdn.sanity.io` and
  `covers.openlibrary.org`, both whitelisted in `next.config.js`
  `remotePatterns`. New domains must be added there.
- **Design system** — all of it is in `app/globals.css`. There's no CSS
  framework.
- **`hooks/useDoorOpening.ts`** — the home page doors' resting state
  (`data-rest`, `data-ajar-leaf`) is set on the DOM after mount, not held in
  React state. The server always renders the doors shut, so there's no
  hydration mismatch, and an ajar door eases open by itself. A click is held
  (2.7s bookcase, 2.3s castle) before `router.push`, so the visitor sees
  the room first; modified clicks and reduced motion go straight through.
- **A third "pull a random book" icon on `/catalog`** — the header already
  has two (either side of the nav), and the catalog page puts another by
  its title. That's on purpose: it's where browsing happens. Don't remove
  it as a duplicate.
- **Unused images live outside the site** — spare paintings and textures
  are kept in `bibliophagist_library/assets/spare/` (full-size painting
  originals in `assets/paintings/`), not `public/`, so they aren't deployed.
- **Home page textures** — `public/textures/` holds CC0 photo textures
  (Poly Haven walnut, castle stone and medieval oak; a CC0 shelf photo from
  Wikimedia Commons, graded and composed into `bookshelf-wall.jpg`, with the
  lever book cut from it). The bookcase's lever and shelf-front positions in
  `globals.css` are measured from that image; re-cropping it means
  re-measuring them.
- **Prototypes** — earlier designs are archived outside the repo, with
  restore steps: the home page doors in
  `bibliophagist_library/prototypes/home-doors/`, and the Music room's
  turntable and gatefold pop-ups (the gramophone won) in
  `bibliophagist_library/prototypes/music-player/`.

## Working on this

- **Test navigation and caching with `npm run build && npm run start`**, not
  `npm run dev`. Dev mode behaves differently for caching, back-button
  behaviour, and error boundaries.
- This is **Next.js 16** specifically. Caching, image config, ESLint, and
  routing have all changed across recent majors — check current docs rather
  than assuming older patterns.
- After dependency changes, confirm what's actually installed:
  `npm ls next react react-dom eslint-config-next`.
- If Turbopack complains about a missing module factory in dev, it's stale
  build cache — delete `.next` and restart. Common right after `npm install`.
- **Formatting:** the code is formatted by Prettier (settings in
  `.prettierrc`), and `.gitattributes` / `.editorconfig` fix line endings to
  LF. After writing code, run `npm run format`, or turn on "Format on Save"
  in VS Code with the Prettier extension. `npm run format:check` lists files
  that have drifted. Formatting-only changes go in their own commit.
- **Security headers** are set in `next.config.js` (`contentSecurityPolicy`).
  Pages may load only from this site plus a short list: book covers from
  Open Library (and the Internet Archive, where it keeps them) and Sanity's
  CDN. The only site that may be shown in a frame is Apple Music's player
  (`embed.music.apple.com`), in the Music room's record pop-up; adding
  Spotify's means adding its host to `frame-src` and `PLAYABLE` in
  `lib/music-links.ts`. Audio may come only from Apple's preview server
  (`audio-ssl.itunes.apple.com`, `media-src`): the Music room's previews.
- **Music room previews:** in Studio, a playlist's **Preview songs (Music
  room)** takes Apple Music song links (Share → Copy Link on a song). When a
  record opens on `/librarian/music`, one of them, picked at random, plays
  Apple's 30-second preview, with Pause and Play in the pop-up. The site
  looks the previews up with Apple's free iTunes lookup (no key), on the
  server, cached for a day. A record without songs opens silently.
- **Music room covers:** each playlist's record stands in a sleeve with a
  public-domain painting as its cover, listed in `lib/music-covers.ts`
  (matched by the playlist's name in Studio, or its link) and credited on
  the Sources page. To give a playlist a cover: crop the painting square,
  save it at 700px in `public/covers/` (keep the original in
  `assets/covers/`, outside git), and add an entry. Without one, a playlist
  gets a designed cover in its shelf's colour. Renaming a playlist in
  Studio means renaming its entry's `match` too. **Adding covers, images,
  embeds or scripts from a new site?** Add its host there, or it quietly
  won't load; the browser console names what was blocked.

---

## Known rough edges

Honest list, so future-you doesn't rediscover these from scratch.

- **Catalog filter clicks can lag 10 minutes after a publish.** The webhook
  refreshes the book list, book and genre pages and the catalog's first
  search at once, but plain-view answers from `/api/books/search` sit in
  Vercel's cache for up to 10 minutes.
- **The home page falls back to placeholder books on a Sanity error.** The
  shared list (`sharedList` in `lib/sanity/queries.ts`) still falls back
  instead of throwing, for the home shelves, the count, the sitemap and the
  random book. The home page refreshes every minute, so it heals quickly.
- **Family edits need a full resync for Typesense.** Editing
  `lib/genres/families.ts` changes the Sanity search at once, but the
  Typesense index only picks it up on the next restart or
  `npm run sync:typesense`. A resync doesn't clear the catalog's saved
  plain-view searches either: they update on the next publish or within
  12 hours.
- **Substring search in the fallback.** The Sanity search matches substrings,
  so there "fiction" also finds books tagged "Non-Fiction". Typesense matches
  genres as whole words; the fallback only answers when Typesense can't.
