import { automationGuard } from '@/lib/automation';
import { EXPORT_COLUMNS, loansForExport, toCsv } from '@/lib/reminders';

/**
 * GET /api/automation/export: every loan, for the weekly backup to the
 * "Library loans backup" Google Sheet (Activepieces "Weekly backup" flow;
 * M3-BORROWING.md §12, §16.5).
 *
 * Only Activepieces can call it (the `x-library-secret` header). Each row
 * is: call number, title, member (or "Name (left)"), lent, due, returned,
 * handover. No phone, email or address.
 *
 *   200  { ok: true, columns, csv, csv_with_header, values, rows }
 *        `csv` is the loans as CSV text without a header row (the sheet
 *        keeps its own row 1); `csv_with_header` puts the header row first,
 *        for a sheet step that clears row 1 too. The flow uses one of these
 *        in Google Sheets' "Insert Multiple Rows" (CSV format), which pastes
 *        every row as is. `values` (rows as lists) and `rows` (rows as
 *        objects keyed by column name) hold the same data.
 *   401  wrong or missing secret
 *   503  the site isn't set up yet
 */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const refused = automationGuard(request);
  if (refused) return refused;

  const values = await loansForExport();
  const rows = values.map((row) => Object.fromEntries(EXPORT_COLUMNS.map((column, i) => [column, row[i]])));
  return Response.json(
    {
      ok: true,
      columns: EXPORT_COLUMNS,
      csv: toCsv(values),
      csv_with_header: toCsv([EXPORT_COLUMNS, ...values]),
      values,
      rows,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
