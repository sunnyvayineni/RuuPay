import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser, clearAuthSession, api, getAuthToken, decodeJwt } from '../services/api';

export default function ProfilePage() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const token = getAuthToken();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [decodedClaims, setDecodedClaims] = useState(null);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (token) {
      setDecodedClaims(decodeJwt(token));
    }

    const fetchProfile = async () => {
      setLoading(true);
      try {
        const data = await api.getProfile();
        setProfile(data);
      } catch (err) {
        setError(err.message || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      
      {/* Title */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 0.25rem 0', color: '#0f172a' }}>
          User Profile &amp; Security Credentials
        </h1>
        <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>
          Manage your verified RupeePay identity, JWT claims, and security settings
        </p>
      </div>

      {error && (
        <div className="pv-alert pv-alert-error">
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>error</span>
          <div>{error}</div>
        </div>
      )}

      {/* Profile Details Panel (Flat - No card container shadow) */}
      <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff', padding: '2rem', marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', paddingBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', marginBottom: '1.5rem' }}>
          <div style={{ width: '56px', height: '56px', border: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '28px' }}>person</span>
          </div>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: '#0f172a', margin: 0 }}>
              {profile?.fullName || user.fullName || user.username}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
              <span className="pv-badge pv-badge-success">{profile?.role || user.role || 'ROLE_USER'}</span>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>User ID: #{user.id}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem' }}>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Username
            </div>
            <div style={{ fontSize: '0.9375rem', fontWeight: 500, color: '#0f172a', marginTop: '0.25rem' }}>
              @{profile?.username || user.username}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Verified Email
            </div>
            <div style={{ fontSize: '0.9375rem', fontWeight: 500, color: '#0f172a', marginTop: '0.25rem' }}>
              {profile?.email || user.email}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Contact Phone
            </div>
            <div style={{ fontSize: '0.9375rem', fontWeight: 500, color: '#0f172a', marginTop: '0.25rem' }}>
              {profile?.phone || 'Not provided'}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Registered On
            </div>
            <div style={{ fontSize: '0.9375rem', fontWeight: 500, color: '#0f172a', marginTop: '0.25rem' }}>
              {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : 'Active'}
            </div>
          </div>
        </div>
      </div>

      {/* Security Credentials & Decoded JWT (Flat border) */}
      <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff', padding: '1.5rem', marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>security</span>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', margin: 0 }}>
            JWT Session Token &amp; Claims Inspector
          </h3>
        </div>

        <p style={{ fontSize: '0.8125rem', color: '#64748b', margin: '0 0 0.75rem 0' }}>
          HMAC SHA-256 signed bearer token validated on every financial transaction route:
        </p>

        {decodedClaims && (
          <div style={{ marginBottom: '1rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', backgroundColor: '#f8fafc', padding: '0.75rem', border: '1px solid #e2e8f0', fontSize: '0.75rem' }}>
            <div>
              <span style={{ color: '#64748b' }}>Subject (sub):</span> <strong>{decodedClaims.sub}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>User ID:</span> <strong>{decodedClaims.userId}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Assigned Role:</span> <strong>{decodedClaims.role}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Expires:</span> <strong>{decodedClaims.exp ? new Date(decodedClaims.exp * 1000).toLocaleTimeString() : '-'}</strong>
            </div>
          </div>
        )}

        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '0.75rem', fontSize: '0.75rem', wordBreak: 'break-all', fontFamily: 'var(--font-mono)', color: '#475569' }}>
          {token ? token : 'No active session token'}
        </div>
      </div>

      {/* Sign Out Button */}
      <div style={{ display: 'flex', gap: '1rem' }}>
        <button onClick={handleLogout} className="pv-btn pv-btn-danger">
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>logout</span>
          Sign Out of Account
        </button>
      </div>

    </div>
  );
}
