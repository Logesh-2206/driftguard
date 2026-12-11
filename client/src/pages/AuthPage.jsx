import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ name, email, password });
      }
    } catch (err) {
      const detail = err.details?.[0]?.message;
      setError(detail || err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoCredentials() {
    setMode('login');
    setEmail('demo@driftguard.dev');
    setPassword('DemoPass123!');
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand-mark">
          <span className="brand-icon">
            <ShieldCheck size={20} />
          </span>
          <span>DriftGuard</span>
        </div>

        <p className="auth-subtitle">
          Catch missing keys, type mismatches, and accidentally shared secrets across{' '}
          <code>development</code>, <code>staging</code>, and <code>production</code> before deploy.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                className="input"
                placeholder="Logesh T M"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'register' ? 8 : 1}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 4 }}
            disabled={submitting}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>

        <div style={{ marginTop: 16, textAlign: 'center', fontSize: '0.86rem', color: '#475569' }}>
          {mode === 'login' ? (
            <>
              New here?{' '}
              <button
                type="button"
                className="btn btn-ghost"
                style={{ color: '#2563eb', fontWeight: 600, padding: 0 }}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                className="btn btn-ghost"
                style={{ color: '#2563eb', fontWeight: 600, padding: 0 }}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                Sign in
              </button>
            </>
          )}
        </div>

        <div className="demo-hint">
          <div>
            <strong>Seeded demo account:</strong> <code>demo@driftguard.dev</code> /{' '}
            <code>DemoPass123!</code>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fillDemoCredentials}>
            Fill Demo Credentials
          </button>
        </div>
      </div>
    </div>
  );
}
