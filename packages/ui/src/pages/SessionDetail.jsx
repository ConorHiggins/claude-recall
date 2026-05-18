import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { marked } from 'marked';
import DiscussionTab from './session-detail/DiscussionTab.jsx';
import SnippetsTab from './session-detail/SnippetsTab.jsx';
import FilesTab from './session-detail/FilesTab.jsx';
import { formatDate, formatDuration } from '../utils/formatters.js';
import './SessionDetail.css';

marked.setOptions({ breaks: true, gfm: true });

const TABS = [
  { key: 'discussion', label: (s) => 'Discussion' },
  { key: 'snippets',   label: (s) => `Code snippets${s.codeSnippets?.length ? ` (${s.codeSnippets.length})` : ''}` },
  { key: 'files',      label: (s) => `File changes${s.fileChanges?.length ? ` (${s.fileChanges.length})` : ''}` },
];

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
        {TABS.map(t => (
          <button key={t.key} className={`tab ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
            {t.label(session)}
          </button>
        ))}
      </div>

      {tab === 'discussion' && <DiscussionTab session={session} summaryEnabled={summaryEnabled} />}
      {tab === 'snippets'   && <SnippetsTab snippets={session.codeSnippets || []} />}
      {tab === 'files'      && <FilesTab changes={session.fileChanges || []} turns={session.turns || []} />}
    </div>
  );
}
