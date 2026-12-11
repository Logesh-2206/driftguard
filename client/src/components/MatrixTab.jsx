import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Lock, Pencil, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { StatusBadge } from './StatusBadge.jsx';

export function MatrixTab({
  data,
  revealSecrets,
  onToggleRevealSecrets,
  onSaveEnvironment,
  onRequestRevealedMatrix,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [editingEnv, setEditingEnv] = useState(null);
  const [draftEntries, setDraftEntries] = useState([]);
  const [revisionNote, setRevisionNote] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copiedCell, setCopiedCell] = useState('');

  async function handleCopyCell(cellId, value) {
    await navigator.clipboard.writeText(value);
    setCopiedCell(cellId);
    setTimeout(() => setCopiedCell((curr) => (curr === cellId ? '' : curr)), 1500);
  }

  const environments = data.project.environments;

  async function startEditing(envName) {
    setError('');
    try {
      // Ensure we load unmasked values before editing so secrets are never overwritten by mask characters
      const latest = revealSecrets ? data : await onRequestRevealedMatrix();
      const entries = [];

      for (const row of latest.matrix) {
        const cell = row.values[envName];
        if (cell && cell.status !== 'absent') {
          entries.push({ key: row.key, value: cell.value });
        } else if (row.declared) {
          entries.push({ key: row.key, value: '' });
        }
      }

      setDraftEntries(entries);
      setRevisionNote('');
      setEditingEnv(envName);
    } catch (err) {
      setError(err.message || 'Could not load values for editing');
    }
  }

  function updateDraftValue(key, value) {
    setDraftEntries((prev) =>
      prev.map((item) => (item.key === key ? { ...item, value } : item))
    );
  }

  function removeDraftKey(key) {
    setDraftEntries((prev) => prev.filter((item) => item.key !== key));
  }

  function addDraftKey() {
    const cleaned = newKey.trim();
    if (!cleaned) return;
    if (draftEntries.some((item) => item.key === cleaned)) {
      setError(`Key "${cleaned}" already exists in ${editingEnv}.`);
      return;
    }
    setError('');
    setDraftEntries((prev) => [...prev, { key: cleaned, value: newValue }]);
    setNewKey('');
    setNewValue('');
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const entriesToSave = draftEntries.filter((entry) => entry.value !== '');
      await onSaveEnvironment(editingEnv, {
        entries: entriesToSave,
        note: revisionNote.trim() || `Updated ${editingEnv} values`,
        expectedVersion: data.environments[editingEnv]?.version,
      });
      setEditingEnv(null);
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  }

  const filteredRows = data.matrix.filter((row) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchesKey = row.key.toLowerCase().includes(q);
      const matchesDesc = row.description.toLowerCase().includes(q);
      if (!matchesKey && !matchesDesc) return false;
    }

    if (filter === 'secrets') return row.isSecret;
    if (filter === 'issues') {
      return environments.some((e) => {
        const s = row.values[e]?.status;
        return s === 'missing' || s === 'invalid' || s === 'undeclared';
      });
    }
    return true;
  });

  if (editingEnv) {
    return (
      <div className="card">
        <div className="toolbar">
          <div>
            <h3 style={{ margin: 0 }}>Editing Environment: <span className="mono">{editingEnv}</span></h3>
            <p className="page-desc" style={{ marginTop: 4 }}>
              Leave a key blank or remove it to unset it. Saving records a new versioned snapshot.
            </p>
          </div>
          <div className="toolbar-group">
            <button type="button" className="btn btn-secondary" onClick={() => setEditingEnv(null)}>
              <X size={15} /> Cancel
            </button>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={handleSave}>
              <Save size={15} /> {saving ? 'Saving...' : 'Save Revision'}
            </button>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="field" style={{ maxWidth: 480 }}>
          <label htmlFor="rev-note">Revision Note</label>
          <input
            id="rev-note"
            className="input"
            placeholder="e.g. Rotated JWT secret and fixed PORT"
            value={revisionNote}
            onChange={(e) => setRevisionNote(e.target.value)}
          />
        </div>

        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Key</th>
                <th>Value</th>
                <th style={{ width: 64 }} />
              </tr>
            </thead>
            <tbody>
              {draftEntries.map((item) => (
                <tr key={item.key}>
                  <td className="mono" style={{ fontWeight: 600 }}>{item.key}</td>
                  <td>
                    <input
                      className="input mono"
                      value={item.value}
                      onChange={(e) => updateDraftValue(item.key, e.target.value)}
                      placeholder="(unset)"
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      title="Remove key"
                      onClick={() => removeDraftKey(item.key)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="toolbar-group" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ marginBottom: 0, flex: '1 1 220px' }}>
            <label htmlFor="new-env-key">Add Key</label>
            <input
              id="new-env-key"
              className="input mono"
              placeholder="NEW_FEATURE_FLAG"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
            />
          </div>
          <div className="field" style={{ marginBottom: 0, flex: '2 1 300px' }}>
            <label htmlFor="new-env-val">Value</label>
            <input
              id="new-env-val"
              className="input mono"
              placeholder="true"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
            />
          </div>
          <button type="button" className="btn btn-secondary" onClick={addDraftKey}>
            <Plus size={15} /> Add Pair
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="toolbar">
        <div className="toolbar-group">
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: 10, top: 11, color: '#64748b' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32, width: 240 }}
              placeholder="Filter keys..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: 155 }}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All Keys ({data.matrix.length})</option>
            <option value="issues">Issues Only</option>
            <option value="secrets">Secrets Only</option>
          </select>
        </div>

        <div className="toolbar-group">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onToggleRevealSecrets}
          >
            {revealSecrets ? <EyeOff size={15} /> : <Eye size={15} />}
            {revealSecrets ? 'Mask Secrets' : 'Reveal Secrets'}
          </button>
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <div className="card empty-state">
          <p>No configuration keys match your current filter.</p>
          <p style={{ fontSize: '0.84rem' }}>
            Add contract keys in the <strong>Schema Contract</strong> tab or import a <code>.env</code> file.
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Key & Contract</th>
                {environments.map((envName) => {
                  const report = data.environments[envName];
                  return (
                    <th key={envName}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span className="mono">{envName} ({report?.readinessScore ?? 100}%)</span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => startEditing(envName)}
                        >
                          <Pencil size={12} /> Edit
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr key={row.key}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className="mono" style={{ fontWeight: 700 }}>{row.key}</span>
                      {row.isSecret && (
                        <span title="Secret key" style={{ color: '#64748b', display: 'inline-flex' }}>
                          <Lock size={13} />
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                      <span className="badge badge-neutral">{row.type}</span>
                      {row.declared ? (
                        row.required ? (
                          <span className="badge badge-info">required</span>
                        ) : (
                          <span className="badge badge-neutral">optional</span>
                        )
                      ) : (
                        <StatusBadge status="undeclared" label="undeclared" />
                      )}
                    </div>
                    {row.description && (
                      <div style={{ marginTop: 4, fontSize: '0.78rem', color: '#64748b' }}>
                        {row.description}
                      </div>
                    )}
                  </td>

                  {environments.map((envName) => {
                    const cell = row.values[envName];
                    const cellId = `${row.key}:${envName}`;
                    const canCopy = cell.hasValue && !cell.isMasked;
                    return (
                      <td key={envName}>
                        <div className="cell-box">
                          <div
                            className={`cell-value cell-${cell.status}`}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}
                          >
                            <span style={{ overflowWrap: 'anywhere' }}>
                              {cell.hasValue ? cell.value : <span style={{ opacity: 0.6 }}>(empty)</span>}
                            </span>
                            {canCopy && (
                              <button
                                type="button"
                                className="btn btn-ghost"
                                style={{ padding: 2, color: '#64748b', flexShrink: 0 }}
                                title="Copy value"
                                onClick={() => handleCopyCell(cellId, cell.value)}
                              >
                                {copiedCell === cellId ? <Check size={13} color="#047857" /> : <Copy size={13} />}
                              </button>
                            )}
                          </div>
                          {cell.error && <span className="cell-error-text">{cell.error}</span>}
                          {cell.status === 'undeclared' && (
                            <span style={{ fontSize: '0.74rem', color: '#b45309' }}>
                              Not in schema contract
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
