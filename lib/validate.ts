/**
 * Checks for ids and dates that arrive from forms and addresses, before
 * they reach the database. Queries are parameterised either way; these
 * make a garbled value get a friendly "missing" answer here instead of a
 * database error.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A database id (uuid): 8-4-4-4-12 hex digits. */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** A real calendar date as YYYY-MM-DD (so not 2026-02-30 or 2026-13-01). */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}
