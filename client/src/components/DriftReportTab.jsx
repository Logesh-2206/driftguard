import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { StatusBadge } from './StatusBadge.jsx';

export function DriftReportTab({ data }) {
  const [severityFilter, setSeverityFilter] = useState('all');
  const environments = data.project.environments;

  const filteredIssues = data.issues.filter((issue) =>
    severityFilter === 'all' ? true : issue.severity === severityFilter
  );

  function renderIcon(severity) {
    if (severity === 'critical') return <ShieldAlert size={17} color="#b91c1c" />;
    if (severity === 'warning') return <AlertTriangle size={17} color="#b45309" />;
    return <Info size={17} color="#0369a1" />;
  }

  return (
    <div>
      <div className="stats-grid">
        {environments.map((envName) => {
          const report = data.environments[envName];
          return (
            <div key={envName} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stat-label mono">{envName}</span>
                <StatusBadge status={report.status} />
              </div>
              <div className="stat-value">{report.readinessScore}%</div>
              <div style={{ marginTop: 8, fontSize: '0.82rem', color: '#475569' }}>
                {report.keyCount} keys · v{report.version} · {report.criticalCount} critical,{' '}
                {report.warningCount} warnings
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="toolbar">
          <div>
            <h3 style={{ margin: 0 }}>Detected Drift & Validation Diagnostics</h3>
            <p className="page-desc" style={{ marginTop: 4 }}>
              Checks required keys, typed values, undeclared keys, and secrets accidentally reused across environments.
            </p>
          </div>
          <select
            className="select"
            style={{ width: 170 }}
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
          >
            <option value="all">All Severities ({data.issues.length})</option>
            <option value="critical">Critical ({data.summary.criticalCount})</option>
            <option value="warning">Warnings ({data.summary.warningCount})</option>
            <option value="info">Info</option>
          </select>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 size={34} color="#047857" style={{ marginBottom: 8 }} />
            <div style={{ fontWeight: 600, color: '#0f172a' }}>No drift issues detected</div>
            <p style={{ fontSize: '0.86rem', margin: '6px 0 0' }}>
              All environments satisfy your typed schema contract cleanly.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Rule</th>
                  <th>Key</th>
                  <th>Environment</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredIssues.map((issue, idx) => (
                  <tr key={`${issue.code}-${issue.key}-${issue.environment}-${idx}`}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {renderIcon(issue.severity)}
                        <StatusBadge status={issue.severity} />
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: '0.79rem' }}>{issue.code}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>{issue.key}</td>
                    <td className="mono">{issue.environment}</td>
                    <td>{issue.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
