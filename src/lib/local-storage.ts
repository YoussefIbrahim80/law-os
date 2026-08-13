// The localStorage data layer (loadFromStorage/saveToStorage) was retired in the
// Supabase migration — all entity data now persists to Supabase. Only the CSV
// export helper remains (still used by the list pages' "Export" buttons).

// Excel, LibreOffice and Google Sheets treat a cell whose text begins with = + - @ (or a
// leading tab / carriage return) as a FORMULA, and wrapping the cell in double quotes does
// NOT stop that — quoting is CSV framing, not a value escape. Every field exported here is
// firm-entered free text (client names, expense descriptions, case titles), so a colleague
// who types `=HYPERLINK("http://attacker.example","Invoice")` into a client name has that
// formula execute in whoever opens the export.
//
// The mitigation is a leading apostrophe, which spreadsheets strip on display. Plain numbers
// are exempt so that negative amounts (-1500) stay numeric rather than becoming text.
const FORMULA_LEAD = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^-?\d+(?:\.\d+)?$/;

function csvCell(value: unknown): string {
  const str = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  const safe = FORMULA_LEAD.test(str) && !PLAIN_NUMBER.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportToCSV(data: Record<string, unknown>[], filename: string): void {
  if (!data.length) return;
  const headers = Object.keys(data[0]);
  const csv = [
    headers.map(csvCell).join(","),
    ...data.map(row => headers.map(h => csvCell(row[h])).join(","))
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}_${new Date().toISOString().split("T")[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
