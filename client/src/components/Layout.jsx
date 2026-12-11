import { FolderKanban, LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function Layout({ projects, activeProjectId, onSelectDashboard, onSelectProject, children }) {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-mark">
          <span className="brand-icon">
            <ShieldCheck size={19} />
          </span>
          <span>DriftGuard</span>
        </div>

        <nav className="sidebar-nav">
          <button
            type="button"
            className={`nav-item ${!activeProjectId ? 'active' : ''}`}
            onClick={onSelectDashboard}
          >
            <LayoutDashboard size={17} />
            <span>Overview</span>
          </button>

          {projects.length > 0 && <div className="sidebar-section-label">Projects</div>}
          {projects.map((project) => (
            <button
              key={project.id}
              type="button"
              className={`nav-item ${activeProjectId === project.id ? 'active' : ''}`}
              onClick={() => onSelectProject(project.id)}
            >
              <FolderKanban size={16} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {project.name}
              </span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-meta">
            <div className="user-name">{user?.name}</div>
            <div className="user-email">{user?.email}</div>
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            title="Sign out"
            onClick={logout}
            style={{ color: '#94a3b8' }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  );
}
