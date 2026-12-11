import { Plus, Trash2 } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function DashboardPage({ projects, loading, error, onOpenCreate, onSelectProject, onDeleteProject }) {
  const totalCritical = projects.reduce((sum, p) => sum + (p.summary?.criticalCount || 0), 0);
  const totalSharedSecrets = projects.reduce((sum, p) => sum + (p.summary?.sharedSecretCount || 0), 0);
  const avgReadiness = projects.length
    ? Math.round(
        projects.reduce((sum, p) => sum + (p.summary?.averageReadiness ?? 100), 0) / projects.length
      )
    : 100;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Environment Readiness Overview</h1>
          <p className="page-desc">
            Track configuration contracts, drift warnings, and versioned snapshots across your services.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onOpenCreate}>
          <Plus size={16} /> New Project
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="stats-grid">
        <div className="card">
          <div className="stat-label">Projects</div>
          <div className="stat-value">{projects.length}</div>
        </div>
        <div className="card">
          <div className="stat-label">Avg Readiness Score</div>
          <div className="stat-value">{avgReadiness}%</div>
        </div>
        <div className="card">
          <div className="stat-label">Critical Drift Issues</div>
          <div className="stat-value" style={{ color: totalCritical > 0 ? '#b91c1c' : '#047857' }}>
            {totalCritical}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Shared Secret Alerts</div>
          <div className="stat-value" style={{ color: totalSharedSecrets > 0 ? '#b45309' : '#047857' }}>
            {totalSharedSecrets}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card empty-state">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="card empty-state">
          <h3 style={{ marginTop: 0, color: '#0f172a' }}>No projects yet</h3>
          <p>Create your first config project or run <code>npm run seed</code> to load realistic sample services.</p>
          <button type="button" className="btn btn-primary" onClick={onOpenCreate}>
            <Plus size={16} /> Create Project
          </button>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => {
            const overallStatus =
              project.summary.criticalCount > 0
                ? 'critical'
                : project.summary.warningCount > 0
                ? 'warning'
                : 'healthy';

            return (
              <div
                key={project.id}
                className="card project-card"
                onClick={() => onSelectProject(project.id)}
              >
                <div className="project-card-top">
                  <div>
                    <h3 className="project-card-title">{project.name}</h3>
                    <p className="project-card-desc">
                      {project.description || 'No description provided.'}
                    </p>
                  </div>
                  <StatusBadge status={overallStatus} label={`${project.summary.averageReadiness}%`} />
                </div>

                <div className="env-pills">
                  {project.environmentScores.map((envScore) => (
                    <span key={envScore.environment} className={`env-pill ${envScore.status}`}>
                      <span className="mono">{envScore.environment}</span>
                      <span>{envScore.readinessScore}%</span>
                    </span>
                  ))}
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: 10,
                    borderTop: '1px solid #e2e8f0',
                    fontSize: '0.8rem',
                    color: '#64748b',
                  }}
                >
                  <span>
                    {project.schemaKeyCount} contract keys · {project.summary.criticalCount} critical
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    title="Delete project"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteProject(project);
                    }}
                    style={{ color: '#94a3b8' }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
