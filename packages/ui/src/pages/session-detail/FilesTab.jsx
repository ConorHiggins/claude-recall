import { useState } from 'react';
import SortToggle from './SortToggle.jsx';
import FileGroup from './FileGroup.jsx';

export default function FilesTab({ changes, turns }) {
  const [order, setOrder] = useState('asc');
  if (changes.length === 0) return <div className="tab-content empty">No file changes recorded in this session.</div>;

  const byFile = changes.reduce((acc, c) => {
    if (!acc[c.file_path]) acc[c.file_path] = [];
    acc[c.file_path].push(c);
    return acc;
  }, {});

  const sorted = [...Object.entries(byFile)].sort(([, a], [, b]) => {
    const ai = Math.min(...a.map(c => c.turn_index ?? Infinity));
    const bi = Math.min(...b.map(c => c.turn_index ?? Infinity));
    return order === 'asc' ? ai - bi : bi - ai;
  });

  return (
    <div className="tab-content">
      <div className="tab-toolbar">
        <SortToggle order={order} onChange={setOrder} />
      </div>
      {sorted.map(([filePath, fileChanges]) => (
        <FileGroup key={filePath} filePath={filePath} fileChanges={fileChanges} turns={turns} />
      ))}
    </div>
  );
}
