import { RINGTONE } from './librarian';

/**
 * The Music room's record covers: a public-domain painting for each
 * playlist, cropped square (public/covers/, 700px; the originals are kept
 * outside git in assets/covers/). Listed on the Sources page.
 *
 * `match` is the playlist's name as Studio has it (any case), or its link.
 * A playlist without a cover here gets a designed one in its shelf's
 * colour, with its name set large, so a new playlist never looks unfinished.
 * Renaming a playlist in Studio means renaming its `match` here too.
 */

export type Cover = {
  match: string;
  src: string;
  title: string;
  artist: string;
  year: string;
  /** The painting's page on Wikimedia Commons. */
  sourceUrl: string;
};

export const COVERS: Cover[] = [
  {
    match: 'Jazz mixtape',
    src: '/covers/kandinsky-composition-8.jpg',
    title: 'Composition VIII',
    artist: 'Wassily Kandinsky',
    year: '1923',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kandinsky_-_Composition_8,_July_1923.jpg',
  },
  {
    match: 'Indie India',
    src: '/covers/tagore-city-in-the-night.jpg',
    title: 'City in the Night',
    artist: 'Gaganendranath Tagore',
    year: '1925',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Gaganendranath_Tagore_-_City_in_the_Night,_1925.jpg',
  },
  {
    match: 'Rap out',
    src: '/covers/schwitters-doremefasolasido.jpg',
    title: 'Doremefasolasido',
    artist: 'Kurt Schwitters',
    year: '1930',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Doremefasolasido.jpg',
  },
  {
    match: 'Some rock',
    src: '/covers/roerich-himalayas-sikkim.jpg',
    title: 'Himalayas, Sikkim',
    artist: 'Nicholas Roerich',
    year: 'c. 1928–29',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Nicholas_Roerich_-_Himalayas,_Sikkim.jpg',
  },
  {
    match: RINGTONE.url,
    src: '/covers/af-klint-buddhas-standpoint.jpg',
    title: 'Buddha’s Standpoint in the Earthly Life, No. 3a',
    artist: 'Hilma af Klint',
    year: '1920',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Hilma_af_Klint_-_1920_-_Buddha%27s_Standpoint_in_the_Earthly_Life_-_No_3a.jpg',
  },
];

export function coverFor(entry: { title: string; url: string }): Cover | null {
  const name = entry.title.trim().toLowerCase();
  return COVERS.find((c) => c.match === entry.url || c.match.trim().toLowerCase() === name) ?? null;
}
