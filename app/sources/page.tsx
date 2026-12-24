import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Breadcrumbs, { BROWSE } from '@/components/Breadcrumbs';
import { PAINTINGS, type Painting } from '@/lib/paintings';
import { COVERS } from '@/lib/music-covers';

export const metadata: Metadata = {
  title: 'Sources',
  description:
    'The paintings, textures, type, book data, clock quotes and open-source software this site borrows, and where each came from.',
};

/**
 * The sources page: everything on the site that came from elsewhere, with
 * its terms. Linked from the footer, next to Privacy. The paintings list is
 * built from lib/paintings.ts, so a newly hung painting appears here by
 * itself; the rest is written out below, so change it here if the site
 * starts (or stops) using something.
 */
export default function SourcesPage() {
  const collections = paintingsByCollection();

  return (
    <section className="section section--flush">
      <Breadcrumbs trail={[BROWSE, { label: 'Sources' }]} />
      <div className="section-heading">
        <h1>Sources</h1>
      </div>

      <div className="prose sources">
        <p className="prose-lg">
          Everything here I didn&rsquo;t make myself: where it came from, and on what terms. Nearly all of it was made
          free for anyone to use, and the site is better for it. Thank you.
        </p>

        <h2 className="subhead">Paintings</h2>
        <p>
          Every painting on the site is in the public domain, from these collections. Where the copy used was made by
          someone who asks for credit, they&rsquo;re named beside it.
        </p>
        {collections.map(({ name, terms, paintings }) => (
          <div key={name} className="sources-group">
            <h3>
              {name} <span className="sources-terms">&middot; {terms}</span>
            </h3>
            <ul>
              {paintings.map((p) => (
                <li key={p.src}>
                  <Out href={p.sourceUrl}>
                    <cite>{p.title}</cite>
                  </Out>
                  , {p.artist}, {p.year}
                  {p.credit && (
                    <>
                      {' '}
                      &middot; <Out href={p.credit.url}>{p.credit.text}</Out>,{' '}
                      <Out href={p.credit.licenceUrl}>{p.credit.licence}</Out>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="sources-group">
          <h3>
            Record covers in the Music room{' '}
            <span className="sources-terms">&middot; public domain, via Wikimedia Commons</span>
          </h3>
          <ul>
            {COVERS.map((c) => (
              <li key={c.src}>
                <Out href={c.sourceUrl}>
                  <cite>{c.title}</cite>
                </Out>
                , {c.artist}, {c.year}
              </li>
            ))}
          </ul>
        </div>

        <h2 className="subhead">Textures and photographs</h2>
        <ul>
          <li>
            <Out href="https://polyhaven.com/">Poly Haven</Out> (CC0): the wood and stone of the home page&rsquo;s
            doors, from &ldquo;Natural Walnut Veneer&rdquo;, &ldquo;Castle Wall Variation&rdquo; and &ldquo;Medieval
            Wood&rdquo;.
          </li>
          <li>
            &ldquo;Antique books and encyclopedias&rdquo;, a photograph by Annie Spratt (CC0, via{' '}
            <Out href="https://commons.wikimedia.org/">Wikimedia Commons</Out>): the books in the secret bookshelf.
          </li>
          <li>
            &ldquo;Old paper&rdquo; (public domain, via{' '}
            <Out href="https://commons.wikimedia.org/wiki/File:Old_paper1.jpg">Wikimedia Commons</Out>): the aged page
            that each place on the Book Map opens on.
          </li>
        </ul>

        <h2 className="subhead">Books</h2>
        <ul>
          <li>
            <Out href="https://openlibrary.org/">Open Library</Out>: most of the covers, and details such as the year a
            book was first published.
          </li>
          <li>
            <Out href="https://www.goodreads.com/">Goodreads</Out>: the catalog began as my shelves there, and each
            book&rsquo;s &ldquo;Find this book&rdquo; link goes to its page.
          </li>
        </ul>

        <h2 className="subhead">The literary clock</h2>
        <p>
          The quotes that tell the time, on the home page and under the header, come from three open collections, merged
          and checked here:
        </p>
        <ul>
          <li>
            <Out href="https://github.com/0plus1/ticktockquotes.com">Tick Tock Quotes</Out>: the first 1,444 quotes, and
            the idea of a clock made of them.
          </li>
          <li>
            <Out href="https://github.com/kapoorankush/litclock">litclock</Out>, adapted from{' '}
            <Out href="https://github.com/JohannesNE/literature-clock">literature-clock</Out>.
          </li>
          <li>
            <Out href="https://github.com/srosebattles/quoting_clock">quoting_clock</Out>.
          </li>
        </ul>
        <p>
          Most of the quotes were first gathered by readers of <i>The Guardian</i>. The collection is used under{' '}
          <Out href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</Out>; each excerpt remains its
          author&rsquo;s copyright.
        </p>

        <h2 className="subhead">Type</h2>
        <p>Every typeface here was made in India or for Indian scripts.</p>
        <ul>
          <li>
            <Out href="https://fonts.google.com/specimen/Yatra+One">Yatra One</Out>, by Catherine Leigh Schmidt after
            Mumbai&rsquo;s hand-painted signs, from Google Fonts (
            <Out href="https://openfontlicense.org/open-font-license-official-text/">SIL Open Font License 1.1</Out>):
            the titles and buttons.
          </li>
          <li>
            <Out href="https://fonts.google.com/specimen/Eczar">Eczar</Out>, by Vaibhav Singh at Rosetta, from Google
            Fonts (
            <Out href="https://openfontlicense.org/open-font-license-official-text/">SIL Open Font License 1.1</Out>):
            the headings, book titles and stamps.
          </li>
          <li>
            <Out href="https://www.fontshare.com/fonts/gambetta">Gambetta</Out>, by the Indian Type Foundry, from
            Fontshare (ITF Free Font License 2.0): the text.
          </li>
          <li>
            <Out href="https://fonts.google.com/specimen/Kalam">Kalam</Out>, by the Indian Type Foundry, from Google
            Fonts (
            <Out href="https://openfontlicense.org/open-font-license-official-text/">SIL Open Font License 1.1</Out>):
            the librarian&rsquo;s handwriting.
          </li>
          <li>
            <Out href="https://fonts.google.com/specimen/Tiro+Devanagari+Marathi">Tiro Devanagari Marathi</Out> and{' '}
            <Out href="https://fonts.google.com/specimen/Tiro+Devanagari+Hindi">Hindi</Out>, by John Hudson, Fiona Ross
            and Paul Hanslow at Tiro Typeworks, from Google Fonts (
            <Out href="https://openfontlicense.org/open-font-license-official-text/">SIL Open Font License 1.1</Out>):
            the Marathi and Hindi.
          </li>
        </ul>

        <h2 className="subhead">Elsewhere on the site</h2>
        <ul>
          <li>
            The Book Map began from The Saturday Book Community&rsquo;s lists:{' '}
            <Out href="https://thesaturdaybookcommunity.substack.com/p/bookstores-in-pune">
              Pune&rsquo;s Bookstore and Book Community Scene
            </Out>{' '}
            and{' '}
            <Out href="https://thesaturdaybookcommunity.substack.com/p/exploring-goas-literary-scene">
              Exploring Goa&rsquo;s Literary Scene
            </Out>
            .
          </li>
        </ul>

        <h2 className="subhead">Open-source software</h2>
        <ul>
          <li>
            <Out href="https://nextjs.org/">Next.js</Out> and <Out href="https://react.dev/">React</Out> (MIT): the site
            itself.
          </li>
          <li>
            <Out href="https://www.sanity.io/">Sanity Studio</Out> (MIT): where the catalog is kept.
          </li>
          <li>
            <Out href="https://typesense.org/">Typesense</Out> (GPL-3.0): the catalog search.
          </li>
          <li>
            <Out href="https://www.chartjs.org/">Chart.js</Out> (MIT): the charts in the Story of the Shelves.
          </li>
        </ul>

        <h2 className="subhead">Looked at, not used yet</h2>
        <ul>
          <li>
            <Out href="https://arkivism.com/">Arkivism</Out>: a search across millions of public-domain images, for the
            next paintings to hang.
          </li>
          <li>
            <Out href="https://phosphoricons.com/">Phosphor</Out> (MIT): an icon set, considered for the site and set
            aside for now.
          </li>
        </ul>
      </div>
    </section>
  );
}

/** A link to another site, in a new tab; plain text when there's no address. */
function Out({ href, children }: { href?: string; children: ReactNode }) {
  if (!href) return <>{children}</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/** Where each museum's images come from, by the host of a painting's source link. */
const COLLECTIONS: Record<string, { name: string; terms: string }> = {
  'www.nga.gov': { name: 'National Gallery of Art, Washington', terms: 'Open Access, CC0' },
  'www.metmuseum.org': { name: 'The Metropolitan Museum of Art, New York', terms: 'Open Access, CC0' },
  'www.artic.edu': { name: 'Art Institute of Chicago', terms: 'CC0' },
  'www.musee-orsay.fr': { name: 'Musée d’Orsay, Paris', terms: 'public domain' },
  'commons.wikimedia.org': { name: 'Wikimedia Commons', terms: 'public domain' },
};

/**
 * Every painting hung on the site, once each (one can hang in several
 * places), grouped by collection in COLLECTIONS order; any from elsewhere
 * come last, under their site's name.
 */
function paintingsByCollection(): { name: string; terms: string; paintings: Painting[] }[] {
  const groups = new Map<string, Painting[]>();
  const seen = new Set<string>();
  for (const painting of Object.values(PAINTINGS)) {
    if (!painting || seen.has(painting.src)) continue;
    seen.add(painting.src);
    const host = hostOf(painting.sourceUrl);
    groups.set(host, [...(groups.get(host) ?? []), painting]);
  }
  const order = [...Object.keys(COLLECTIONS), ...[...groups.keys()].filter((h) => !(h in COLLECTIONS))];
  return order
    .filter((host) => groups.has(host))
    .map((host) => ({
      name: COLLECTIONS[host]?.name ?? (host || 'Other collections'),
      terms: COLLECTIONS[host]?.terms ?? 'public domain',
      paintings: groups.get(host)!,
    }));
}

function hostOf(url?: string): string {
  try {
    return url ? new URL(url).hostname : '';
  } catch {
    return '';
  }
}
