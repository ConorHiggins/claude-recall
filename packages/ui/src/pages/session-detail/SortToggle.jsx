export default function SortToggle({ order, onChange }) {
  return (
    <button className="sort-toggle" onClick={() => onChange(order === 'asc' ? 'desc' : 'asc')}>
      {order === 'asc' ? '↑ Oldest first' : '↓ Newest first'}
    </button>
  );
}
