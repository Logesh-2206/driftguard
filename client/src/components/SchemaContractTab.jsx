import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';

const TYPES = ['string', 'number', 'boolean', 'url', 'json'];

export function SchemaContractTab({ schemaKeys, onSaveSchema }) {
  const [rows, setRows] = useState(schemaKeys);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setRows(schemaKeys);
  }, [schemaKeys]);

  function addRow() {
    setRows((prev) => [
      ...prev,
      {
        key: '',
        type: 'string',
        required: true,
        isSecret: false,
        description: '',
        defaultValue: '',
      },
    ]);
  }

  function updateRow(index, field, value) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  }

  function removeRow(index) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave() {
    setError('');
    setSavedMsg('');

    const cleaned = rows
      .map((r) => ({ ...r, key: r.key.trim() }))
      .filter((r) => r.key.length > 0);

    setSaving(true);
    try {
      await onSaveSchema(cleaned);
      setSavedMsg('Schema contract saved and drift diagnostics recalculated.');
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Could not save schema contract');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card">
      <div className="toolbar">
        <div>
          <h3 style={{ margin: 0 }}>Configuration Schema Contract</h3>
          <p className="page-desc" style={{ marginTop: 4 }}>
            Define expected keys, data types, and secret flags enforced across all project environments.
          </p>
        </div>
        <div className="toolbar-group">
          <button type="button" className="btn btn-secondary" onClick={addRow}>
            <Plus size={15} /> Add Contract Key
          </button>
          <button type="button" className="btn btn-primary" disabled={saving} onClick={handleSave}>
            <Save size={15} /> {saving ? 'Saving...' : 'Save Contract'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {savedMsg && <div className="alert alert-success">{savedMsg}</div>}

      {rows.length === 0 ? (
        <div className="empty-state">
          <p>No schema keys defined yet. Click <strong>Add Contract Key</strong> to enforce config validation.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Key Name</th>
                <th>Type</th>
                <th>Required</th>
                <th>Secret</th>
                <th>Description</th>
                <th style={{ width: 56 }} />
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={idx}>
                  <td>
                    <input
                      className="input mono"
                      placeholder="DATABASE_URL"
                      value={row.key}
                      onChange={(e) => updateRow(idx, 'key', e.target.value)}
                    />
                  </td>
                  <td>
                    <select
                      className="select mono"
                      value={row.type}
                      onChange={(e) => updateRow(idx, 'type', e.target.value)}
                    >
                      {TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </td>
                  <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                    <input
                      type="checkbox"
                      checked={row.required}
                      onChange={(e) => updateRow(idx, 'required', e.target.checked)}
                    />
                  </td>
                  <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                    <input
                      type="checkbox"
                      checked={row.isSecret}
                      onChange={(e) => updateRow(idx, 'isSecret', e.target.checked)}
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      placeholder="Purpose of this variable"
                      value={row.description}
                      onChange={(e) => updateRow(idx, 'description', e.target.value)}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      title="Delete contract key"
                      onClick={() => removeRow(idx)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
