import { useState } from 'react';
import SortToggle from './SortToggle.jsx';
import SnippetCard from './SnippetCard.jsx';

export default function SnippetsTab({ snippets }) {
  const [order, setOrder] = useState('asc');
  if (snippets.length === 0) return <div className="tab-content empty">No code snippets in this session.</div>;
  const sorted = order === 'asc' ? snippets : [...snippets].reverse();
  return (
    <div className="tab-content snippets">
      <div className="tab-toolbar">
        <SortToggle order={order} onChange={setOrder} />
      </div>
      {sorted.map((s, i) => <SnippetCard key={i} snippet={s} />)}
    </div>
  );
}
