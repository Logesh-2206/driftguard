const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export class ApiError extends Error {
  constructor(message, status, code, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function getStoredToken() {
  return localStorage.getItem('driftguard_token');
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const authToken = token ?? getStoredToken();
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = data?.error || {};
    throw new ApiError(
      err.message || `Request failed with status ${res.status}`,
      res.status,
      err.code || 'REQUEST_FAILED',
      err.details || null
    );
  }

  return data;
}

export const api = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  me: () => request('/auth/me'),

  listProjects: () => request('/projects'),
  createProject: (payload) => request('/projects', { method: 'POST', body: payload }),
  deleteProject: (projectId) => request(`/projects/${projectId}`, { method: 'DELETE' }),
  updateSchema: (projectId, schemaKeys) =>
    request(`/projects/${projectId}/schema`, { method: 'PUT', body: { schemaKeys } }),

  getMatrix: (projectId, revealSecrets = false) =>
    request(`/projects/${projectId}/matrix?revealSecrets=${revealSecrets}`),
  updateEnvironment: (projectId, envName, payload) =>
    request(`/projects/${projectId}/environments/${envName}`, { method: 'PUT', body: payload }),
  importEnvironment: (projectId, envName, payload) =>
    request(`/projects/${projectId}/environments/${envName}/import`, { method: 'POST', body: payload }),
  exportEnvironment: (projectId, envName, redactSecrets = true) =>
    request(`/projects/${projectId}/environments/${envName}/export?redactSecrets=${redactSecrets}`),
  listRevisions: (projectId, envName, revealSecrets = false) =>
    request(`/projects/${projectId}/environments/${envName}/revisions?revealSecrets=${revealSecrets}`),
  rollbackEnvironment: (projectId, envName, version) =>
    request(`/projects/${projectId}/environments/${envName}/rollback/${version}`, { method: 'POST' }),
};
