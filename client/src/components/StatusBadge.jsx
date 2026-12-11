export function StatusBadge({ status, label }) {
  const normalized = String(status || 'neutral').toLowerCase();
  return <span className={`badge badge-${normalized}`}>{label || normalized}</span>;
}
