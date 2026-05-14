import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStarred } from '../context/StarredProjectsContext.jsx';
import './ProjectList.css';

const SORT_OPTIONS = [
  { value: 'recent-desc',   label: 'Recently updated' },
  { value: 'recent-asc',    label: 'Least recently updated' },
  { value: 'name-asc',      label: 'Name A → Z' },
  { value: 'name-desc',     label: 'Name Z → A' },
  { value: 'sessions-desc', label: 'Most sessions' },
];

export default function ProjectList() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('recent-desc');
  const [searchParams] = useSearchParams();
  const search = searchParams.get('search');
  const { starred, toggle } = useStarred();

  useEffect(() => {
    const url = search
      ? `/api/sessions?search=${encodeURIComponent(search)}`
      : '/api/sessions/projects';

    fetch(url)
      .then(r => r.json())
      .then(data => {
        if (search) {
          const byProject = {};
          for (const s of data) {
            const key = s.project_path || 'Unknown';
            if (!byProject[key]) byProject[key] = { project_path: key, session_count: 0, last_active: s.started_at };
            byProject[key].session_count++;
          }
          setProjects(Object.values(byProject));
        } else {
          setProjects(data);
        }
      })
      .finally(() => setLoading(false));
  }, [search]);

  if (loading) return <div className="page-loading">Loading projects...</div>;

  const sorted = sortProjects(projects, sort, starred);

  return (
    <div className="project-list">
      <div className="project-list-header">
        <h1 className="page-title">{search ? `Results for "${search}"` : 'Projects'}</h1>
        {!search && (
          <select
            className="sort-select"
            value={sort}
            onChange={e => setSort(e.target.value)}
          >
            {SORT_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        )}
      </div>
      {sorted.length === 0 && <p className="empty">No projects found.</p>}
      <div className="project-grid">
        {sorted.map(p => (
          <Link
            key={p.project_path}
            to={`/projects/${encodeURIComponent(p.project_path)}${search ? `?search=${encodeURIComponent(search)}` : ''}`}
            className={`project-card ${starred.has(p.project_path) ? 'starred' : ''}`}
          >
            <button
              className={`star-btn ${starred.has(p.project_path) ? 'is-starred' : ''}`}
              onClick={e => { e.preventDefault(); e.stopPropagation(); toggle(p.project_path); }}
              title={starred.has(p.project_path) ? 'Remove from starred' : 'Add to starred'}
            >
              {starred.has(p.project_path) ? '★' : '☆'}
            </button>
            <div className="project-name">{formatProjectName(p.project_path)}</div>
            <div className="project-path">{p.project_path}</div>
            <div className="project-meta">
              {p.session_count} session{p.session_count !== 1 ? 's' : ''} · Last active {formatDate(p.last_active)}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function sortProjects(projects, sort, starred) {
  return [...projects].sort((a, b) => {
    const aStarred = starred.has(a.project_path) ? 0 : 1;
    const bStarred = starred.has(b.project_path) ? 0 : 1;
    if (aStarred !== bStarred) return aStarred - bStarred;

    switch (sort) {
      case 'recent-asc':
        return new Date(a.last_active) - new Date(b.last_active);
      case 'name-asc':
        return formatProjectName(a.project_path).localeCompare(formatProjectName(b.project_path));
      case 'name-desc':
        return formatProjectName(b.project_path).localeCompare(formatProjectName(a.project_path));
      case 'sessions-desc':
        return b.session_count - a.session_count;
      default:
        return new Date(b.last_active) - new Date(a.last_active);
    }
  });
}

function formatProjectName(path) {
  if (!path) return 'Unknown';
  const parts = path.split('/');
  return parts[parts.length - 1] || path;
}

function formatDate(iso) {
  if (!iso) return 'unknown';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
