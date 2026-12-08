// Server-side pagination controls: the parent refetches when `onChange` fires.
export default function Pagination({ meta, onChange }) {
  if (!meta) return null;
  const { page, totalPages, total } = meta;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="btn ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span aria-live="polite">Page {page} of {totalPages} <small>({total} total)</small></span>
      <button className="btn ghost" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}
