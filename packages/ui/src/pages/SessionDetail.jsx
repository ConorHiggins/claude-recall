import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { marked } from 'marked';
import './SessionDetail.css';

marked.setOptions({ breaks: true, gfm: true });

export default function SessionDetail({ summaryEnabled = false }) {
  const { sessionId } = useParams();
  const [session, setSession] = useState(null);
  const [tab, setTab] = useState('discussion');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/sessions/${sessionId}`)
      .then(r => r.json())
      .then(setSession)
      .finally(() => setLoading(false));
  }, [sessionId]);

  if (loading) return <div className="page-loading">Loading session...</div>;
  if (!session) return <div className="page-loading">Session not found.</div>;

  const resumeCmd = `cd ${session.cwd || '~'} && claude --resume ${session.id}`;
  const copyResume = () => {
    navigator.clipboard.writeText(resumeCmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const projectName = (session.project_path || '').split('/').pop();

  return (
    <div className="session-detail">
      <div className="breadcrumb">
        <Link to="/projects">Projects</Link>
        {session.project_path && (
          <> / <Link to={`/projects/${encodeURIComponent(session.project_path)}`}>{projectName}</Link></>
        )}
        {' '}/ Session
      </div>

      <div className="session-header">
        <h1 className="page-title">{session.title || session.first_message || 'Untitled session'}</h1>
        <button className={`resume-btn ${copied ? 'copied' : ''}`} onClick={copyResume}>
          {copied ? '✓ Copied!' : '⎋ Copy resume command'}
        </button>
      </div>

      <div className="session-meta-bar">
        {session.started_at && <span>{formatDate(session.started_at)}</span>}
        {session.git_branch && <span>🌿 {session.git_branch}</span>}
        <span>{session.user_turn_count} user turns</span>
        <span>{session.tool_call_count} tool calls</span>
        {session.duration_seconds > 0 && <span>⏱ {formatDuration(session.duration_seconds)}</span>}
      </div>

      <div className="tab-bar">
        {[
          { key: 'discussion', label: 'Discussion' },
          { key: 'snippets', label: `Code snippets${session.codeSnippets?.length ? ` (${session.codeSnippets.length})` : ''}` },
          { key: 'files', label: `File changes${session.fileChanges?.length ? ` (${session.fileChanges.length})` : ''}` },
        ].map(t => (
          <button key={t.key} className={`tab ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'discussion' && <DiscussionTab session={session} summaryEnabled={summaryEnabled} />}
      {tab === 'snippets' && <SnippetsTab snippets={session.codeSnippets || []} />}
      {tab === 'files' && <FilesTab changes={session.fileChanges || []} turns={session.turns || []} />}
    </div>
  );
}

function SortToggle({ order, onChange }) {
  return (
    <button className="sort-toggle" onClick={() => onChange(order === 'asc' ? 'desc' : 'asc')}>
      {order === 'asc' ? '↑ Oldest first' : '↓ Newest first'}
    </button>
  );
}

function DiscussionTab({ session, summaryEnabled }) {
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

function SummaryBlock({ session, summaryEnabled }) {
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

function TurnCard({ turn, compactionBefore }) {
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
        <div
          className="turn-content markdown"
          dangerouslySetInnerHTML={{ __html: html }}
        />
        {turn.timestamp && (
          <div className="turn-time">{formatTime(turn.timestamp)}</div>
        )}
      </div>
    </>
  );
}

function SnippetsTab({ snippets }) {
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

function SnippetCard({ snippet }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(snippet.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="snippet-card">
      {snippet.context_before && (
        <div className="snippet-context">💬 {snippet.context_before.slice(0, 150)}{snippet.context_before.length > 150 ? '…' : ''}</div>
      )}
      <div className="snippet-header">
        <span className="snippet-lang">{snippet.language || 'text'}</span>
        <button className={`copy-btn ${copied ? 'copied' : ''}`} onClick={copy}>
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      <pre className="snippet-code"><code>{snippet.content}</code></pre>
    </div>
  );
}

function computeDiff(oldStr, newStr) {
  const oldLines = (oldStr || '').split('\n');
  const newLines = (newStr || '').split('\n');
  const result = [];
  const maxLen = Math.max(oldLines.length, newLines.length);
  for (let i = 0; i < maxLen; i++) {
    const o = oldLines[i];
    const n = newLines[i];
    if (o === undefined) result.push({ type: 'add', line: n });
    else if (n === undefined) result.push({ type: 'remove', line: o });
    else if (o === n) result.push({ type: 'same', line: o });
    else {
      result.push({ type: 'remove', line: o });
      result.push({ type: 'add', line: n });
    }
  }
  return result;
}

function FilesTab({ changes, turns }) {
  const [order, setOrder] = useState('asc');
  if (changes.length === 0) return <div className="tab-content empty">No file changes recorded in this session.</div>;

  const byFile = changes.reduce((acc, c) => {
    if (!acc[c.file_path]) acc[c.file_path] = [];
    acc[c.file_path].push(c);
    return acc;
  }, {});

  const entries = Object.entries(byFile);
  // Sort by the first turn_index seen in each file group
  const sorted = [...entries].sort(([, a], [, b]) => {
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

function FileGroup({ filePath, fileChanges, turns }) {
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

function FileChange({ change, index, turns }) {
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

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(seconds) {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return s > 0 ? `${m}m ${s}s` : `${m}m`;
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts = [`${h}h`];
  if (m > 0) parts.push(`${m}m`);
  if (s > 0) parts.push(`${s}s`);
  return parts.join(' ');
}
