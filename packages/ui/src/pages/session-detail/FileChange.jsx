import { computeDiff } from '../../utils/diffUtils.js';

export default function FileChange({ change, index, turns }) {
  const isNew = !change.old_content;
  const triggeringTurn = turns?.find(t => t.role === 'user' && t.turn_index <= change.turn_index)
    ? turns.filter(t => t.role === 'user' && t.turn_index <= change.turn_index).pop()
    : null;

  if (isNew) {
    const preview = (change.new_content || '').split('\n').slice(0, 8).join('\n');
    const totalLines = (change.new_content || '').split('\n').length;
    return (
      <div className="file-change">
        {triggeringTurn && (
          <div className="change-context">💬 {triggeringTurn.content.slice(0, 120)}{triggeringTurn.content.length > 120 ? '…' : ''}</div>
        )}
        <div className="change-label">New file · {totalLines} lines</div>
        <pre className="diff-block">
          {preview.split('\n').map((line, i) => (
            <div key={i} className="diff-line diff-add"><span className="diff-gutter">+</span>{line}</div>
          ))}
          {totalLines > 8 && <div className="diff-truncated">…{totalLines - 8} more lines</div>}
        </pre>
      </div>
    );
  }

  const diff = computeDiff(change.old_content, change.new_content);
  const relevant = diff.filter(d => d.type !== 'same');
  const added = relevant.filter(d => d.type === 'add').length;
  const removed = relevant.filter(d => d.type === 'remove').length;

  return (
    <div className="file-change">
      {triggeringTurn && (
        <div className="change-context">💬 {triggeringTurn.content.slice(0, 120)}{triggeringTurn.content.length > 120 ? '…' : ''}</div>
      )}
      <div className="change-label">
        <span className="diff-stat-add">+{added}</span>
        <span className="diff-stat-remove">−{removed}</span>
        {index > 0 && <span className="change-number">Edit {index + 1}</span>}
      </div>
      <pre className="diff-block">
        {diff.map((d, i) => d.type === 'same' ? null : (
          <div key={i} className={`diff-line diff-${d.type}`}>
            <span className="diff-gutter">{d.type === 'add' ? '+' : '−'}</span>
            {d.line}
          </div>
        ))}
      </pre>
    </div>
  );
}
