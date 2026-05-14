import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import ProjectList from './pages/ProjectList.jsx';
import SessionList from './pages/SessionList.jsx';
import SessionDetail from './pages/SessionDetail.jsx';
import About from './pages/About.jsx';
import { StarredProjectsProvider } from './context/StarredProjectsContext.jsx';
import './App.css';

export default function App() {
  const [summaryEnabled, setSummaryEnabled] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then(r => r.json())
      .then(d => setSummaryEnabled(d.summaryEnabled ?? false))
      .catch(() => {});
  }, []);

  return (
    <StarredProjectsProvider>
    <div className="app">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/projects" replace />} />
          <Route path="/projects" element={<ProjectList />} />
          <Route path="/projects/:projectPath" element={<SessionList />} />
          <Route path="/sessions/:sessionId" element={<SessionDetail summaryEnabled={summaryEnabled} />} />
          <Route path="/about" element={<About />} />
        </Routes>
      </main>
    </div>
    </StarredProjectsProvider>
  );
}
