import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, setAuthSession } from '../services/api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    usernameOrEmail: '',
    password: '',
  });
  const [challenge, setChallenge] = useState(null); // set when the account also needs its PIN
  const [pin, setPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = challenge ? await api.verifyPin(challenge, pin) : await api.login(formData);
      if (res.twoFactorRequired && !res.token) {
        setChallenge(res.challengeToken);
        return;
      }
      setAuthSession(res.token, {
        id: res.id,
        username: res.username,
        email: res.email,
        fullName: res.fullName,
        role: res.role,
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '440px', margin: '3.5rem auto', padding: '0 1.5rem' }}>
      
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '48px', height: '48px', border: '1px solid #e2e8f0', marginBottom: '1rem', backgroundColor: '#ffffff' }}>
          <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>lock</span>
        </div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 0.5rem 0', color: '#0f172a' }}>
          Sign in to PayVault
        </h1>
        <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>
          Enter your credentials to access your financial ledger &amp; digital wallet
        </p>
      </div>

      <div style={{ border: '1px solid #e2e8f0', padding: '2rem', backgroundColor: '#ffffff' }}>
        {error && (
          <div className="pv-alert pv-alert-error">
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>error</span>
            <div>{error}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: '#334155', marginBottom: '0.5rem' }}>
              Username or Email
            </label>
            <input
              type="text"
              name="usernameOrEmail"
              value={formData.usernameOrEmail}
              onChange={handleChange}
              placeholder="e.g. alice or user@domain.com"
              required
              className="pv-input"
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label style={{ fontSize: '0.8125rem', fontWeight: 500, color: '#334155' }}>
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{ background: 'none', border: 'none', fontSize: '0.75rem', color: '#64748b', cursor: 'pointer', padding: 0 }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="••••••••"
              required
              className="pv-input"
            />
          </div>

          {challenge && (
            <div>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: '#334155', marginBottom: '0.5rem' }}>
                6-digit security PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                required
                autoFocus
                className="pv-input"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="pv-btn pv-btn-primary"
            style={{ width: '100%', height: '2.5rem', marginTop: '0.5rem' }}
          >
            {loading ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>login</span>
                Sign In
              </>
            )}
          </button>
        </form>

        <div style={{ borderTop: '1px solid #f1f5f9', marginTop: '1.5rem', paddingTop: '1.25rem', textAlign: 'center', fontSize: '0.8125rem', color: '#64748b' }}>
          Don't have an account?{' '}
          <Link to="/register" style={{ color: '#0f172a', fontWeight: 600, textDecoration: 'none' }}>
            Create one
          </Link>
        </div>
      </div>

    </div>
  );
}
