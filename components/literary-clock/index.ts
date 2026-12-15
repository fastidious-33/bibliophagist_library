/**
 * The literary clock (PLAN.md, "The literary clock"): self-contained, so it
 * can move to its own repo later. Nothing here imports from the rest of
 * the site; its styles are the "Literary clock" block in app/globals.css.
 */
export { default as ClockStrip } from './ClockStrip';
export { default as ClockPage } from './ClockPage';
export { TypedText } from './TypedLine';
export { Highlighted } from './highlight';
export { pickQuote, useLiteraryClock, useLiteraryClockHour } from './useLiteraryClock';
export type { ClockQuote, HourQuotes } from './types';
