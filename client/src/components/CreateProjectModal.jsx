import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export function CreateProjectModal({ onClose, onCreate }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [envText, setEnvText] = useState('development, staging, production');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const environments = envText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (environments.length === 0) {
      setError('Specify at least one environment name.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({ name, description, environments });
      onClose();
    } catch (err) {
      const detailMsg = err.details?.[0]?.message;
      setError(detailMsg || err.message || 'Could not create project');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2>New Config Project</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="proj-name">Project Name</label>
            <input
              id="proj-name"
              className="input"
              placeholder="e.g. Checkout Service"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />
          </div>

          <div className="field">
            <label htmlFor="proj-desc">Description</label>
            <input
              id="proj-desc"
              className="input"
              placeholder="Short summary of the service"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="proj-envs">Environments (comma-separated)</label>
            <input
              id="proj-envs"
              className="input mono"
              value={envText}
              onChange={(e) => setEnvText(e.target.value)}
              required
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
