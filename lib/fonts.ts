import localFont from 'next/font/local';
import { Kalam, Tiro_Devanagari_Hindi, Tiro_Devanagari_Marathi } from 'next/font/google';

/*
 * The site's type (2026-12-24). Every family is Indian-designed or made for
 * Indian scripts, and free to use (licences in app/fonts/ and on /sources):
 *   Yatra One  signs: page titles, the wordmark, home titles, buttons
 *   Eczar      print headings: subheads, book titles, stamps, first letters
 *   Gambetta   text: body, labels, the librarian's sentences
 *   Kalam      the librarian's hand: card titles, the slip, the letter rack
 *   Tiro       Devanagari: Marathi (and Hindi), behind every role
 * Yatra and Eczar are English-only files, and Gambetta has no Devanagari,
 * so Marathi in any of them falls through to Tiro (globals.css font
 * stacks). Kalam keeps its own: Marathi in the librarian's hand stays
 * handwritten.
 */

// Signs. Google Fonts' Latin part of Yatra One v16 (Catherine Leigh
// Schmidt), self-hosted so it carries no Devanagari: next/font/google
// always serves every part of a font under one name. One weight only.
export const yatra = localFont({
  src: '../app/fonts/YatraOne-Latin.woff2',
  weight: '400',
  style: 'normal',
  variable: '--font-yatra',
  display: 'swap',
  fallback: ['Georgia', 'serif'],
});

// Print headings and stamps. Google Fonts' Latin part of Eczar v27
// (Vaibhav Singh, Rosetta), variable 400–800, self-hosted as above.
export const eczar = localFont({
  src: '../app/fonts/Eczar-Latin-Variable.woff2',
  weight: '400 800',
  style: 'normal',
  variable: '--font-eczar',
  display: 'swap',
  fallback: ['Georgia', 'serif'],
});

// Body, labels (call numbers, controls — with tabular figures) and the
// librarian's sentences. Variable font, so every weight 300–700 is real,
// never synthesised. The italic is a true italic (separate file).
export const gambetta = localFont({
  src: [
    { path: '../app/fonts/Gambetta-Variable.woff2', weight: '300 700', style: 'normal' },
    { path: '../app/fonts/Gambetta-VariableItalic.woff2', weight: '300 700', style: 'italic' },
  ],
  variable: '--font-gambetta',
  display: 'swap',
  fallback: ['Georgia', 'serif'],
});

// The librarian's hand (Indian Type Foundry): the painted cards' titles,
// the slip's heading and signature, the letter rack, a map pick. Not
// preloaded: every page would otherwise fetch it; the pages that use it
// load it when the text appears, so it may show in the fallback for a
// moment (swap). To undo, delete `preload: false`.
export const kalam = Kalam({
  weight: ['400', '700'],
  subsets: ['latin', 'devanagari'],
  variable: '--font-kalam',
  display: 'swap',
  preload: false,
});

// Marathi (Tiro Typeworks), with a true italic for Marathi in italic text.
// Only its Devanagari is ever used: every stack puts an English font
// first. Not preloaded: it downloads only on pages with Marathi.
export const tiroMarathi = Tiro_Devanagari_Marathi({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['devanagari'],
  variable: '--font-tiro-mr',
  display: 'swap',
  preload: false,
});

// Hindi: the same design with Hindi letterforms (श and ल are written
// differently in Marathi). Saved reading's letter and postcard heads.
export const tiroHindi = Tiro_Devanagari_Hindi({
  weight: '400',
  subsets: ['devanagari'],
  variable: '--font-tiro-hi',
  display: 'swap',
  preload: false,
});
