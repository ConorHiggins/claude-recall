import { useState } from 'react';
import FileChange from './FileChange.jsx';

export default function FileGroup({ filePath, fileChanges, turns }) {
  const [expanded, setExpanded] = useState(false);
  const isNew = fileChanges.every(c => !c.old_content);
  const changeCount = fileChanges.length;

  return (
    <div className="file-group-card">
      <button className="file-group-header" onClick={() => setExpanded(v => !v)}>
        <div className="file-group-left">
          <span className="file-expand-icon">{expanded ? '▾' : '▸'}</span>
          <span className="file-path-text">{filePath}</span>
        </div>
        <div className="file-group-right">
          <span className={`file-type-badge ${isNew ? 'badge-new' : 'badge-edit'}`}>
            {isNew ? 'Created' : 'Modified'}
          </span>
          <span className="file-change-count">{changeCount} change{changeCount > 1 ? 's' : ''}</span>
        </div>
      </button>

      {expanded && (
        <div className="file-changes-list">
          {fileChanges.map((change, i) => (
            <FileChange key={i} change={change} index={i} turns={turns} />
          ))}
        </div>
      )}
    </div>
  );
}
