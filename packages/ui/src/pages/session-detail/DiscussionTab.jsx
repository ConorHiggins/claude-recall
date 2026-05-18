import { useState } from 'react';
import SummaryBlock from './SummaryBlock.jsx';
import TurnCard from './TurnCard.jsx';
import SortToggle from './SortToggle.jsx';

export default function DiscussionTab({ session, summaryEnabled }) {
  const [order, setOrder] = useState('asc');
  const turns = [...(session.turns || [])];
  if (order === 'desc') turns.reverse();

  return (
    <div className="tab-content">
      <SummaryBlock session={session} summaryEnabled={summaryEnabled} />

      <div className="timeline-heading-row">
        <span className="timeline-heading">Turns</span>
        <SortToggle order={order} onChange={setOrder} />
      </div>
      <div className="timeline">
        {turns.map((turn, i) => (
          <TurnCard key={i} turn={turn} compactionBefore={
            session.compactionSummaries?.find(c =>
              turn.timestamp && c.triggered_at && c.triggered_at < turn.timestamp
              && (i === 0 || !session.turns[i - 1]?.timestamp || c.triggered_at > session.turns[i - 1].timestamp)
            )
          } />
        ))}
        {(!session.turns || session.turns.length === 0) && (
          <p className="empty">No conversation turns recorded for this session.</p>
        )}
      </div>
    </div>
  );
}
