// Builds CSV text. Cells starting with = + - @ are prefixed with ' to stop spreadsheet formula injection.
function cell(value) {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function toCsv(columns, rows) {
  const head = columns.map(c => cell(c.label)).join(',');
  const body = rows.map(r => columns.map(c => cell(r[c.key])).join(','));
  return [head, ...body].join('\n') + '\n';
}

module.exports = { toCsv, cell };
