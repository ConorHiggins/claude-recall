import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useStarred } from '../context/StarredProjectsContext.jsx';
import './Sidebar.css';

export default function Sidebar() {
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState([]);
  const navigate = useNavigate();
  const { starred, toggle } = useStarred();

  useEffect(() => {
    fetch('/api/sessions/projects')
      .then(r => r.json())
      .then(setProjects)
      .catch(() => {});
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (query.trim()) navigate(`/projects?search=${encodeURIComponent(query.trim())}`);
  };

  const starredProjects = projects.filter(p => starred.has(p.project_path));
  const unstarredProjects = projects.filter(p => !starred.has(p.project_path));

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <span className="sidebar-logo">◈</span>
        <span className="sidebar-title">Claude Recall</span>
      </div>

      <form className="search-form" onSubmit={handleSearch}>
        <input
          className="search-input"
          type="text"
          placeholder="Search sessions..."
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </form>

      <nav className="sidebar-nav">
        <NavLink to="/projects" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          All projects
        </NavLink>
        <NavLink to="/about" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          About
        </NavLink>

        {starredProjects.length > 0 && (
          <>
            <div className="nav-section-label">Starred</div>
            {starredProjects.map(p => (
              <ProjectNavItem key={p.project_path} project={p} starred toggle={toggle} />
            ))}
          </>
        )}

        {unstarredProjects.length > 0 && (
          <>
            <div className="nav-section-label">Projects</div>
            {unstarredProjects.map(p => (
              <ProjectNavItem key={p.project_path} project={p} starred={false} toggle={toggle} />
            ))}
          </>
        )}
      </nav>
    </aside>
  );
}

function ProjectNavItem({ project, starred, toggle }) {
  const name = project.project_path.split('/').pop();
  return (
    <div className="nav-item-wrapper">
      <NavLink
        to={`/projects/${encodeURIComponent(project.project_path)}`}
        className={({ isActive }) => `nav-item nav-item-project ${isActive ? 'active' : ''}`}
        title={project.project_path}
      >
        <span className="nav-project-name">{name}</span>
        <span className="nav-project-count">{project.session_count}</span>
      </NavLink>
      <button
        className={`nav-star-btn ${starred ? 'is-starred' : ''}`}
        onClick={() => toggle(project.project_path)}
        title={starred ? 'Remove from starred' : 'Add to starred'}
      >
        {starred ? '★' : '☆'}
      </button>
    </div>
  );
}
