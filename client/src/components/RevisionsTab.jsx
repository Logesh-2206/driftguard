import { useCallback, useEffect, useState } from 'react';
import { Copy, Download, History, RotateCcw, Upload } from 'lucide-react';
import { api } from '../api/client.js';

export function RevisionsTab({ projectId, environments, revealSecrets, onDataChanged }) {
  const [selectedEnv, setSelectedEnv] = useState(environments[0] || 'development');
  const [revisions, setRevisions] = useState([]);
  const [loadingRevs, setLoadingRevs] = useState(true);

  const [rawText, setRawText] = useState('');
  const [importMode, setImportMode] = useState('merge');
  const [importNote, setImportNote] = useState('');
  const [importing, setImporting] = useState(false);

  const [redactSecrets, setRedactSecrets] = useState(true);
  const [exportedText, setExportedText] = useState('');
  const [exportedFilename, setExportedFilename] = useState('');
  const [copied, setCopied] = useState(false);

  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadRevisions = useCallback(async () => {
    setLoadingRevs(true);
    setError('');
    try {
      const res = await api.listRevisions(projectId, selectedEnv, revealSecrets);
      setRevisions(res.revisions);
    } catch (err) {
      setError(err.message || 'Could not load revision history');
    } finally {
      setLoadingRevs(false);
    }
  }, [projectId, selectedEnv, revealSecrets]);

  useEffect(() => {
    loadRevisions();
    setExportedText('');
  }, [loadRevisions]);

  async function handleImport(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setImporting(true);
    try {
      const res = await api.importEnvironment(projectId, selectedEnv, {
        rawText,
        mode: importMode,
        note: importNote.trim() || `Imported .env (${importMode})`,
      });
      const warnSuffix = res.warnings?.length
        ? ` (${res.warnings.length} line warning${res.warnings.length > 1 ? 's' : ''})`
        : '';
      setFeedback(`Imported ${res.importedCount} keys into ${selectedEnv} as v${res.version}${warnSuffix}.`);
      setRawText('');
      setImportNote('');
      await Promise.all([loadRevisions(), onDataChanged()]);
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  }

  async function handleExport() {
    setError('');
    try {
      const res = await api.exportEnvironment(projectId, selectedEnv, redactSecrets);
      setExportedText(res.content);
      setExportedFilename(res.filename || `${selectedEnv}.env`);
      setCopied(false);
    } catch (err) {
      setError(err.message || 'Export failed');
    }
  }

  function handleDownload() {
    if (!exportedText) return;
    const blob = new Blob([exportedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = exportedFilename || `${selectedEnv}.env`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopy() {
    if (!exportedText) return;
    await navigator.clipboard.writeText(exportedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleRollback(version) {
    if (!window.confirm(`Roll back "${selectedEnv}" to revision v${version}?`)) return;
    setError('');
    setFeedback('');
    try {
      const res = await api.rollbackEnvironment(projectId, selectedEnv, version);
      setFeedback(`Rolled back ${selectedEnv} to v${version} (saved as v${res.version}).`);
      await Promise.all([loadRevisions(), onDataChanged()]);
    } catch (err) {
      setError(err.message || 'Rollback failed');
    }
  }

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-group">
          {environments.map((envName) => (
            <button
              key={envName}
              type="button"
              className={`btn btn-sm ${selectedEnv === envName ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSelectedEnv(envName)}
            >
              <span className="mono">{envName}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="two-col">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Upload size={17} /> Import <code>.env</code> into <span className="mono">{selectedEnv}</span>
            </h3>
            <form onSubmit={handleImport}>
              <div className="field">
                <label htmlFor="env-raw">Paste .env Content</label>
                <textarea
                  id="env-raw"
                  className="textarea"
                  placeholder={'PORT=8080\nDATABASE_URL="mongodb://127.0.0.1:27017/app"\nENABLE_CACHE=true'}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  required
                />
              </div>

              <div className="toolbar-group" style={{ marginBottom: 14 }}>
                <select
                  className="select"
                  style={{ width: 170 }}
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value)}
                >
                  <option value="merge">Merge with existing</option>
                  <option value="replace">Replace entire env</option>
                </select>
                <input
                  className="input"
                  style={{ flex: 1 }}
                  placeholder="Revision note (optional)"
                  value={importNote}
                  onChange={(e) => setImportNote(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={importing}>
                {importing ? 'Importing...' : `Import into ${selectedEnv}`}
              </button>
            </form>
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Download size={17} /> Export <code>.env</code>
            </h3>
            <div className="toolbar" style={{ marginBottom: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
                <input
                  type="checkbox"
                  checked={redactSecrets}
                  onChange={(e) => setRedactSecrets(e.target.checked)}
                />
                Redact secret keys as <code>&lt;REDACTED&gt;</code>
              </label>
              <div className="toolbar-group">
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleExport}>
                  Generate Output
                </button>
                {exportedText && (
                  <>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownload}>
                      <Download size={14} /> Download
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleCopy}>
                      <Copy size={14} /> {copied ? 'Copied' : 'Copy'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {exportedText && (
              <pre
                style={{
                  margin: 0,
                  padding: 12,
                  borderRadius: 6,
                  background: '#0f172a',
                  color: '#e2e8f0',
                  overflowX: 'auto',
                  fontSize: '0.8rem',
                }}
              >
                {exportedText}
              </pre>
            )}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <History size={17} /> Revision History (<span className="mono">{selectedEnv}</span>)
          </h3>

          {loadingRevs ? (
            <p style={{ color: '#64748b' }}>Loading revisions...</p>
          ) : revisions.length === 0 ? (
            <p style={{ color: '#64748b' }}>No revisions recorded yet.</p>
          ) : (
            revisions.map((rev, idx) => (
              <div key={rev.id} className="revision-item">
                <div className="revision-head">
                  <div>
                    <strong className="mono">v{rev.version}</strong>{' '}
                    <span style={{ fontSize: '0.84rem', color: '#475569' }}>
                      — {rev.note || 'Update'}
                    </span>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>
                      {new Date(rev.createdAt).toLocaleString()} · {rev.entryCount} keys
                    </div>
                  </div>
                  {idx > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleRollback(rev.version)}
                    >
                      <RotateCcw size={13} /> Rollback
                    </button>
                  )}
                </div>

                {rev.changes.length > 0 && (
                  <div className="diff-list">
                    {rev.changes.map((chg) => (
                      <div key={`${chg.key}-${chg.action}`} className={`diff-line diff-${chg.action}`}>
                        {chg.action === 'added' && `+ ${chg.key}=${chg.nextValue}`}
                        {chg.action === 'removed' && `- ${chg.key}=${chg.previousValue}`}
                        {chg.action === 'updated' &&
                          `~ ${chg.key}: ${chg.previousValue} -> ${chg.nextValue}`}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
