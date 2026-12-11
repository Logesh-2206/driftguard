import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { api } from './api/client.js';
import { Layout } from './components/Layout.jsx';
import { CreateProjectModal } from './components/CreateProjectModal.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ProjectPage } from './pages/ProjectPage.jsx';

function WorkspaceApp() {
  const { user, loading: authLoading } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [error, setError] = useState('');
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!user) return;
    setLoadingProjects(true);
    setError('');
    try {
      const res = await api.listProjects();
      setProjects(res.projects);
    } catch (err) {
      setError(err.message || 'Could not fetch projects');
    } finally {
      setLoadingProjects(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadProjects();
    } else {
      setProjects([]);
      setActiveProjectId(null);
    }
  }, [user, loadProjects]);

  async function handleCreateProject(payload) {
    const res = await api.createProject(payload);
    await loadProjects();
    setActiveProjectId(res.project.id);
  }

  async function handleDeleteProject(project) {
    if (!window.confirm(`Delete "${project.name}" and all its revision history?`)) return;
    try {
      await api.deleteProject(project.id);
      if (activeProjectId === project.id) {
        setActiveProjectId(null);
      }
      await loadProjects();
    } catch (err) {
      setError(err.message || 'Could not delete project');
    }
  }

  if (authLoading) {
    return (
      <div className="auth-page">
        <div style={{ color: '#e2e8f0' }}>Loading DriftGuard...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <Layout
      projects={projects}
      activeProjectId={activeProjectId}
      onSelectDashboard={() => setActiveProjectId(null)}
      onSelectProject={(id) => setActiveProjectId(id)}
    >
      {activeProjectId ? (
        <ProjectPage
          projectId={activeProjectId}
          onBack={() => setActiveProjectId(null)}
          onProjectsMutated={loadProjects}
        />
      ) : (
        <DashboardPage
          projects={projects}
          loading={loadingProjects}
          error={error}
          onOpenCreate={() => setShowCreateModal(true)}
          onSelectProject={(id) => setActiveProjectId(id)}
          onDeleteProject={handleDeleteProject}
        />
      )}

      {showCreateModal && (
        <CreateProjectModal
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateProject}
        />
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceApp />
    </AuthProvider>
  );
}
