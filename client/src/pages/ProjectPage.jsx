import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  FileCode2,
  Grid2x2,
  History,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api/client.js';
import { MatrixTab } from '../components/MatrixTab.jsx';
import { DriftReportTab } from '../components/DriftReportTab.jsx';
import { SchemaContractTab } from '../components/SchemaContractTab.jsx';
import { RevisionsTab } from '../components/RevisionsTab.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function ProjectPage({ projectId, onBack, onProjectsMutated }) {
  const [activeTab, setActiveTab] = useState('matrix');
  const [revealSecrets, setRevealSecrets] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMatrix = useCallback(
    async (reveal = revealSecrets) => {
      setError('');
      try {
        const res = await api.getMatrix(projectId, reveal);
        setData(res);
        return res;
      } catch (err) {
        setError(err.message || 'Could not load project matrix');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [projectId, revealSecrets]
  );

  useEffect(() => {
    setLoading(true);
    setActiveTab('matrix');
    loadMatrix(revealSecrets);
  }, [projectId, loadMatrix, revealSecrets]);

  async function handleSaveEnvironment(envName, payload) {
    await api.updateEnvironment(projectId, envName, payload);
    await loadMatrix(revealSecrets);
    onProjectsMutated();
  }

  async function handleSaveSchema(schemaKeys) {
    await api.updateSchema(projectId, schemaKeys);
    await loadMatrix(revealSecrets);
    onProjectsMutated();
  }

  if (loading && !data) {
    return <div className="card empty-state">Loading project workspace...</div>;
  }

  if (error && !data) {
    return (
      <div className="card">
        <div className="alert alert-error">{error}</div>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={15} /> Back to Overview
        </button>
      </div>
    );
  }

  if (!data) return null;

  const overallStatus =
    data.summary.criticalCount > 0
      ? 'critical'
      : data.summary.warningCount > 0
      ? 'warning'
      : 'healthy';

  return (
    <div>
      <div className="page-header">
        <div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ paddingLeft: 0, color: '#475569', marginBottom: 6 }}
            onClick={onBack}
          >
            <ArrowLeft size={15} /> All Projects
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h1 className="page-title">{data.project.name}</h1>
            <StatusBadge
              status={overallStatus}
              label={`Readiness ${data.summary.averageReadiness}%`}
            />
          </div>
          {data.project.description && <p className="page-desc">{data.project.description}</p>}
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => loadMatrix(revealSecrets)}
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'matrix' ? 'active' : ''}`}
          onClick={() => setActiveTab('matrix')}
        >
          <Grid2x2 size={16} /> Env Matrix
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'drift' ? 'active' : ''}`}
          onClick={() => setActiveTab('drift')}
        >
          <Activity size={16} /> Drift Report ({data.issues.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'schema' ? 'active' : ''}`}
          onClick={() => setActiveTab('schema')}
        >
          <FileCode2 size={16} /> Schema Contract ({data.project.schemaKeys.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'revisions' ? 'active' : ''}`}
          onClick={() => setActiveTab('revisions')}
        >
          <History size={16} /> Import / Export & History
        </button>
      </div>

      {activeTab === 'matrix' && (
        <MatrixTab
          data={data}
          revealSecrets={revealSecrets}
          onToggleRevealSecrets={() => setRevealSecrets((v) => !v)}
          onSaveEnvironment={handleSaveEnvironment}
          onRequestRevealedMatrix={() => api.getMatrix(projectId, true)}
        />
      )}

      {activeTab === 'drift' && <DriftReportTab data={data} />}

      {activeTab === 'schema' && (
        <SchemaContractTab
          schemaKeys={data.project.schemaKeys}
          onSaveSchema={handleSaveSchema}
        />
      )}

      {activeTab === 'revisions' && (
        <RevisionsTab
          projectId={projectId}
          environments={data.project.environments}
          revealSecrets={revealSecrets}
          onDataChanged={async () => {
            await loadMatrix(revealSecrets);
            onProjectsMutated();
          }}
        />
      )}
    </div>
  );
}
