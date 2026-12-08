// Consistent loading / error / empty states.
export default function StateMessage({ loading, error, empty, emptyText = 'Nothing here yet.', onRetry }) {
  if (loading) return <p className="state" role="status">Loading...</p>;
  if (error) return (
    <div className="state error" role="alert">
      <p>{error}</p>
      {onRetry && <button className="btn ghost" onClick={onRetry}>Try again</button>}
    </div>
  );
  if (empty) return <p className="state">{emptyText}</p>;
  return null;
}
