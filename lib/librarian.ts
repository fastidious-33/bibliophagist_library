import type { PaintingSlot } from './paintings';

/**
 * The Librarian section's content that stays in code (M1-DESIGN.md, M2):
 * name, portrait, bio, the room cards, body art and the Spotify link. The
 * rooms' lists and intros (writings, features, newsletters, bookmarks,
 * playlists) live in Sanity; see lib/sanity/content.ts.
 */

export const LIBRARIAN_NAME = 'Aditya Rajwade';

export const LIBRARIAN_PHOTO = {
  src: '/librarian/aditya-reading.jpg',
  width: 1200,
  height: 1500,
  alt: 'Aditya Rajwade reading a paperback on the grass in a park, in a pink kurta.',
};

export const LIBRARIAN_BIO = [
  'I’m Aditya Rajwade: a data analyst in Pune, co-founder of The Saturday Book Community, and the keeper of these shelves. Books define me; every one I’ve read has become a part of who I am.',
  'This side of the house holds the other things that define me (art, culture and literature): what I write, where I’ve turned up in public, what I read beyond books, the ink on my skin, and the music I’ve been banned from playing.',
];

export type Room = {
  href: string;
  title: string;
  blurb: string;
  slot: PaintingSlot;
};

export const ROOMS: Room[] = [
  {
    href: '/librarian/writings',
    title: 'Writings',
    blurb: 'Reviews, poems and city guides.',
    slot: 'librarianWritings',
  },
  {
    href: '/librarian/featured',
    title: 'Featured in',
    blurb: 'Where I’ve turned up: Instagram, YouTube, the papers.',
    slot: 'librarianFeatured',
  },
  {
    href: '/librarian/saved',
    title: 'Saved reading',
    blurb: 'Newsletters and articles worth your inbox.',
    slot: 'librarianSaved',
  },
  {
    href: '/librarian/body-art',
    title: 'Body art',
    blurb: 'Stories, inked.',
    slot: 'librarianBodyArt',
  },
  {
    href: '/librarian/music',
    title: 'Music',
    blurb: 'The playlists I’ve been banned from playing.',
    slot: 'librarianMusic',
  },
  {
    href: '/librarian/the-saturday-book-community',
    title: 'The Saturday Book Community',
    blurb: 'My book club, in Pune.',
    slot: 'librarianClub',
  },
];

/* ---------- Body art and music links (the rooms’ lists and intros are in
   Sanity: lib/sanity/content.ts) ---------- */

export type Ink = { src: string; width: number; height: number; alt: string };

/** Both tattoos are hers. */
export const UPASANA = { name: 'Upasana', handle: '@upasanainks', url: 'https://www.instagram.com/upasanainks/' };

export const BODY_ART_INTRO = [
  'Stories have defined me my entire life, and I believe they always will. That’s why most of my body art is related to books in one way or another.',
  'I’ve long been fascinated by body art, and I want to decorate myself with the things that define me. So here are some ideas I wanted to share with you. Hopefully they inspire you too.',
];

export const FIRST_TATTOO = {
  image: {
    src: '/librarian/body-art/first-tattoo.jpg',
    width: 1000,
    height: 1066,
    alt: 'A tattoo on the leg: a stack of books wrapped in a ribbon reading “We’re all stories in the end”, with small stars around it.',
  } satisfies Ink,
  text: [
    'I’d promised myself I would get this tattoo with my first paycheck. I came across my soon-to-be tattoo artist on Instagram at just the right time and messaged her straight away. After our first conversation, I was sure I was getting this inked on my leg soon.',
    'Mannnn, I kid you not: it did hurt, but it was bearable. Whatever it was, it was worth it and more.',
  ],
  artist: UPASANA,
  done: '2024',
  artistNote:
    'She’s not only an amazing person but a damn talented artist, with pretty good patience levels. I can’t recommend her enough!',
};

export const SECOND_TATTOO = {
  image: {
    src: '/librarian/body-art/saxophone.jpg',
    width: 1000,
    height: 1230,
    alt: 'A tattoo on the leg: a saxophone player in black and grey, the bell of the saxophone filled in blue.',
  } satisfies Ink,
  text: [
    'Music complements my every mood, and jazz is one of my favourite genres. I’ve loved the saxophone for a long time now; its pure sound resonates with me like nothing else.',
    'I’d been planning an Alice in Wonderland tattoo, but a trip to Goa changed that. I watched this old dude play the sax live, and it was just beautiful.',
    'I took that picture to Upasana, and she turned it into this absolutely gorgeous piece.',
    'Someday, probably, a jazz trio will wind around my calf to keep him company. Alice can wait; she’s on the list below.',
  ],
  artist: UPASANA,
  done: 'December 2025',
};

/**
 * The jazz playlist linked under the saxophone: the first playlist in the
 * Music room (Sanity) with "jazz" in its title. Rename it in Studio and the
 * link falls back to the Music room itself.
 */
export const JAZZ_PLAYLIST_MATCH = /jazz/i;

export const DREAM_INKS_INTRO = 'For when I save up again.';

/** Described in words until there's an image that's mine to show. */
export const DREAM_INKS: string[] = [
  'A little bookshelf on the ankle.',
  'Something from Alice in Wonderland, an utterly whacky book that defines my rabbit holes.',
];

export const BODY_ART_PS = 'P.S. If you have your own saved designs, do share them with me.';

/**
 * The ringtone, a single on its own shelf in the Music room: one Apple
 * Music song link (an album link with ?i=<song> picks the song). Opening it
 * plays the song's preview straight away.
 */
export const RINGTONE = {
  title: 'Everybody Dances to Techno',
  url: 'https://music.apple.com/in/album/everybody-dances-to-techno/1720685545?i=1720685548',
  note: 'It’s what my phone plays when you call.',
};

export const SPOTIFY_PROFILE = 'https://open.spotify.com/user/31yndornxbj5fn6ibhzxlgmslv2y';

/* ---------- The Saturday Book Community (PLAN.md, "The Saturday Book
   Community room"). An overview only: the TSBC site keeps the details, so
   this text names no counts or dates that go stale. Update it here when
   TSBC's meetups or initiatives change. As on the TSBC site, 2026-12-15. ---------- */

const TSBC_SITE = 'https://tsbc-website-eta.vercel.app';

/**
 * The club's own links (not the librarian's: those are CONTACT in lib/site.ts).
 * `site`, `events` and `team` (and the initiatives' `url`s below) aren't
 * linked from the TSBC room while the TSBC site is a work in progress
 * (2026-12-23); kept here to link again once it's live.
 */
export const TSBC = {
  site: TSBC_SITE,
  events: `${TSBC_SITE}/events`,
  team: `${TSBC_SITE}/team`,
  originStory: 'https://thesaturdaybookcommunity.substack.com/p/our-origin-story',
  instagram: 'https://www.instagram.com/thesaturdaybookcommunity/',
  instagramHandle: '@thesaturdaybookcommunity',
  substack: 'https://thesaturdaybookcommunity.substack.com/',
  email: 'thesaturdaybookcommunity@gmail.com',
};

/** "Who we are", in the club's own words (the TSBC site's About page), then mine. */
export const TSBC_INTRO = [
  'We’re a social group of readers, simply put. We want to create a space where people can join in, interact with fellow readers, and geek out to their heart’s content — growing a reading community in Pune and reviving a declining habit, one Sunday at a time.',
  'I co-founded it with Tanmay and Prathamesh in January 2024.',
];

/** "How it started": a few lines, then a link to the full origin story. */
export const TSBC_ORIGIN = [
  'It began with silent reading on Saturdays in Kamla Nehru Park, and chai at the Irani Cafe afterwards. That’s where the name comes from.',
  'Those afternoons made us want a meetup that was all about books, so we started one: the first Books’ Maska, named after bun maska.',
];

/** What we run, as the TSBC site's About page puts it. Each `url` is its page there (not linked for now: see TSBC). */
export const TSBC_INITIATIVES = [
  {
    title: 'Books’ Maska',
    url: `${TSBC_SITE}/initiatives/books-maska`,
    blurb:
      'Monthly, Sundays 4–6 PM. Our flagship meetup. Each month we pick a theme and gather to talk about books that fit it, with a book swap every couple of months and a themed bookmark to take home.',
  },
  {
    title: 'BOTQ: Book of the Quarter',
    url: `${TSBC_SITE}/initiatives/botq`,
    blurb:
      'We pick our next quarterly read together, voted on by the community over social media, then read and discuss it as a group.',
  },
  {
    title: 'Misc Art',
    url: `${TSBC_SITE}/initiatives/misc-art`,
    blurb:
      'Hobbies and creative outlets beyond literature: art swaps, crafts, and anything else worth making time for.',
  },
  {
    title: 'Group Outings',
    url: `${TSBC_SITE}/initiatives/group-outings`,
    blurb: 'Visits to art galleries, museums, and anything else interesting happening around the city.',
  },
];
