import { marked } from 'marked';
import { formatDate, formatTime } from '../../utils/formatters.js';

export default function TurnCard({ turn, compactionBefore }) {
  const html = marked(turn.content || '');
  return (
    <>
      {compactionBefore && (
        <div className="compaction-marker">
          <span>Context compacted · {formatDate(compactionBefore.triggered_at)}</span>
          <div className="compaction-summary">{compactionBefore.summary_text}</div>
        </div>
      )}
      <div className={`turn-card turn-${turn.role}`}>
        <div className="turn-role">{turn.role === 'user' ? 'You' : 'Claude'}</div>
        <div className="turn-content markdown" dangerouslySetInnerHTML={{ __html: html }} />
        {turn.timestamp && <div className="turn-time">{formatTime(turn.timestamp)}</div>}
      </div>
    </>
  );
}
