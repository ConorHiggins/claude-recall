import { createContext, useContext, useState, useCallback } from 'react';

const STORAGE_KEY = 'claude-recall:starred-projects';

function loadStarred() {
  try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); }
  catch { return new Set(); }
}

const StarredContext = createContext(null);

export function StarredProjectsProvider({ children }) {
  const [starred, setStarred] = useState(loadStarred);

  const toggle = useCallback((projectPath) => {
    setStarred(prev => {
      const next = new Set(prev);
      if (next.has(projectPath)) next.delete(projectPath);
      else next.add(projectPath);
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);

  return (
    <StarredContext.Provider value={{ starred, toggle }}>
      {children}
    </StarredContext.Provider>
  );
}

export function useStarred() {
  return useContext(StarredContext);
}
