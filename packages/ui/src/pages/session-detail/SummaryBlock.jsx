import { useState } from 'react';
import { marked } from 'marked';

export default function SummaryBlock({ session, summaryEnabled }) {
  const [summary, setSummary] = useState(session.summary || null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const hasPrs = session.prLinks?.length > 0;

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${session.id}/summarise`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setSummary(data.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className={`summary-block ${summary ? 'has-summary' : 'no-summary'}`}>
      <div className="summary-label">TL;DR</div>

      {summary ? (
        <div className="summary-text" dangerouslySetInnerHTML={{ __html: marked(summary) }} />
      ) : (
        <div className="summary-empty-row">
          <p className="summary-hint">
            {generating ? 'Generating…' : summaryEnabled ? 'No summary yet for this session.' : 'Summaries require an Anthropic API key.'}
          </p>
          {!generating && summaryEnabled && (
            <button className="generate-btn" onClick={handleGenerate}>Generate summary</button>
          )}
          {error && <p className="summary-error">{error}</p>}
        </div>
      )}

      {hasPrs && (
        <div className="summary-prs">
          <div className="summary-prs-label">Pull requests</div>
          <div className="summary-prs-list">
            {session.prLinks.map((pr, i) => (
              <a key={i} href={pr.pr_url} target="_blank" rel="noreferrer" className="pr-link">
                <span className="pr-repo">{pr.pr_repository}</span>
                <span className="pr-number">#{pr.pr_number}</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
