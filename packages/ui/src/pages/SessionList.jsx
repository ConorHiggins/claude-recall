import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import './SessionList.css';

export default function SessionList() {
  const { projectPath } = useParams();
  const [searchParams] = useSearchParams();
  const search = searchParams.get('search');
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams({ project: decodeURIComponent(projectPath) });
    if (search) params.set('search', search);
    fetch(`/api/sessions?${params}`)
      .then(r => r.json())
      .then(setSessions)
      .finally(() => setLoading(false));
  }, [projectPath, search]);

  if (loading) return <div className="page-loading">Loading sessions...</div>;

  const projectName = decodeURIComponent(projectPath).split('/').pop();

  return (
    <div className="session-list">
      <div className="breadcrumb">
        <Link to="/projects">Projects</Link> / {projectName}
      </div>
      <h1 className="page-title">{projectName}</h1>
      {sessions.length === 0 && <p className="empty">No sessions found.</p>}
      <div className="session-items">
        {sessions.map(s => (
          <Link key={s.id} to={`/sessions/${s.id}`} className="session-card">
            <div className="session-card-header">
              <span className={`session-title ${s.status === 'stub' ? 'stub-title' : ''}`}>{s.title || s.first_message || 'Untitled session'}</span>
              {s.status === 'stub' ? (
                <span className="session-badge stub-badge">Prompt only</span>
              ) : (
                <span className={`session-badge ${s.summary ? 'has-summary' : ''}`}>
                  {s.summary ? 'Summarised' : 'No summary'}
                </span>
              )}
            </div>
            <div className="session-preview">{!s.title && s.first_message ? '' : s.first_message}</div>
            <div className="session-meta">
              <span>{formatDate(s.started_at)}</span>
              {s.git_branch && <span>🌿 {s.git_branch}</span>}
              <span>{s.user_turn_count} turns</span>
              {s.pr_count > 0 && <span>🔗 {s.pr_count} PR{s.pr_count > 1 ? 's' : ''}</span>}
              {s.snippet_count > 0 && <span>{'<>'} {s.snippet_count} snippets</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
