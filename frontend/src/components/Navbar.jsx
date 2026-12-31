import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { getCurrentUser, clearAuthSession } from '../services/api';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getCurrentUser();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    clearAuthSession();
    setMobileMenuOpen(false);
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff', position: 'sticky', top: 0, zIndex: 100 }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 1rem', height: '4rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <Link to="/" onClick={closeMenu} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none', color: '#0f172a' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>account_balance</span>
            <span style={{ fontWeight: 700, fontSize: '1.125rem', letterSpacing: '-0.02em' }}>PayVault</span>
            <span style={{ fontSize: '0.7rem', fontWeight: 500, color: '#64748b', border: '1px solid #e2e8f0', padding: '0.1rem 0.35rem', borderRadius: '2px' }}>FINANCIAL</span>
          </Link>

          {/* Desktop Navigation Links */}
          {user && (
            <nav className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Link
                to="/dashboard"
                style={{
                  fontSize: '0.875rem',
                  fontWeight: isActive('/dashboard') ? 600 : 400,
                  color: isActive('/dashboard') ? '#0f172a' : '#64748b',
                  textDecoration: 'none',
                  padding: '0.375rem 0.75rem',
                  borderBottom: isActive('/dashboard') ? '2px solid #0f172a' : '2px solid transparent'
                }}
              >
                Dashboard
              </Link>
              <Link
                to="/wallet"
                style={{
                  fontSize: '0.875rem',
                  fontWeight: isActive('/wallet') ? 600 : 400,
                  color: isActive('/wallet') ? '#0f172a' : '#64748b',
                  textDecoration: 'none',
                  padding: '0.375rem 0.75rem',
                  borderBottom: isActive('/wallet') ? '2px solid #0f172a' : '2px solid transparent'
                }}
              >
                Wallet
              </Link>
              <Link
                to="/transfer"
                style={{
                  fontSize: '0.875rem',
                  fontWeight: isActive('/transfer') ? 600 : 400,
                  color: isActive('/transfer') ? '#0f172a' : '#64748b',
                  textDecoration: 'none',
                  padding: '0.375rem 0.75rem',
                  borderBottom: isActive('/transfer') ? '2px solid #0f172a' : '2px solid transparent'
                }}
              >
                P2P Transfer
              </Link>
              <Link
                to="/ledger"
                style={{
                  fontSize: '0.875rem',
                  fontWeight: isActive('/ledger') ? 600 : 400,
                  color: isActive('/ledger') ? '#0f172a' : '#64748b',
                  textDecoration: 'none',
                  padding: '0.375rem 0.75rem',
                  borderBottom: isActive('/ledger') ? '2px solid #0f172a' : '2px solid transparent'
                }}
              >
                Ledger
              </Link>
            </nav>
          )}
        </div>

        {/* Desktop User Account / Auth Actions */}
        <div className="desktop-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Link
                to="/profile"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  textDecoration: 'none',
                  color: '#0f172a',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  padding: '0.35rem 0.65rem',
                  border: '1px solid #e2e8f0',
                  borderRadius: '4px'
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>person</span>
                <span>{user.username}</span>
              </Link>
              <button
                onClick={handleLogout}
                className="pv-btn pv-btn-outline"
                style={{ height: '2rem', padding: '0 0.65rem', fontSize: '0.8125rem' }}
                title="Logout"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>logout</span>
                Logout
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Link to="/login" className="pv-btn pv-btn-outline" style={{ height: '2.1rem', fontSize: '0.8125rem' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>login</span>
                Sign In
              </Link>
              <Link to="/register" className="pv-btn pv-btn-primary" style={{ height: '2.1rem', fontSize: '0.8125rem' }}>
                Create Account
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Hamburger Button */}
        <div className="mobile-toggle" style={{ display: 'none' }}>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="pv-btn pv-btn-outline"
            style={{ padding: '0.35rem', height: '2.25rem', width: '2.25rem' }}
            aria-label="Toggle Menu"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>

      </div>

      {/* Mobile Drawer Navigation Menu */}
      {mobileMenuOpen && (
        <div className="mobile-drawer" style={{ borderTop: '1px solid #e2e8f0', backgroundColor: '#ffffff', padding: '1rem' }}>
          {user ? (
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: '0.5rem' }}>
                <span className="material-symbols-outlined">person</span>
                <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{user.username}</span>
                <span className="pv-badge pv-badge-success" style={{ marginLeft: 'auto' }}>{user.role || 'ROLE_USER'}</span>
              </div>
              <Link
                to="/dashboard"
                onClick={closeMenu}
                style={{
                  fontSize: '0.9375rem',
                  fontWeight: isActive('/dashboard') ? 600 : 400,
                  color: '#0f172a',
                  textDecoration: 'none',
                  padding: '0.625rem 0.75rem',
                  backgroundColor: isActive('/dashboard') ? '#f1f5f9' : 'transparent',
                  borderRadius: '4px'
                }}
              >
                Dashboard
              </Link>
              <Link
                to="/wallet"
                onClick={closeMenu}
                style={{
                  fontSize: '0.9375rem',
                  fontWeight: isActive('/wallet') ? 600 : 400,
                  color: '#0f172a',
                  textDecoration: 'none',
                  padding: '0.625rem 0.75rem',
                  backgroundColor: isActive('/wallet') ? '#f1f5f9' : 'transparent',
                  borderRadius: '4px'
                }}
              >
                Wallet &amp; Balances
              </Link>
              <Link
                to="/transfer"
                onClick={closeMenu}
                style={{
                  fontSize: '0.9375rem',
                  fontWeight: isActive('/transfer') ? 600 : 400,
                  color: '#0f172a',
                  textDecoration: 'none',
                  padding: '0.625rem 0.75rem',
                  backgroundColor: isActive('/transfer') ? '#f1f5f9' : 'transparent',
                  borderRadius: '4px'
                }}
              >
                P2P Transfer
              </Link>
              <Link
                to="/ledger"
                onClick={closeMenu}
                style={{
                  fontSize: '0.9375rem',
                  fontWeight: isActive('/ledger') ? 600 : 400,
                  color: '#0f172a',
                  textDecoration: 'none',
                  padding: '0.625rem 0.75rem',
                  backgroundColor: isActive('/ledger') ? '#f1f5f9' : 'transparent',
                  borderRadius: '4px'
                }}
              >
                Financial Ledger (SHA-256)
              </Link>
              <Link
                to="/profile"
                onClick={closeMenu}
                style={{
                  fontSize: '0.9375rem',
                  fontWeight: isActive('/profile') ? 600 : 400,
                  color: '#0f172a',
                  textDecoration: 'none',
                  padding: '0.625rem 0.75rem',
                  backgroundColor: isActive('/profile') ? '#f1f5f9' : 'transparent',
                  borderRadius: '4px'
                }}
              >
                Profile &amp; JWT Credentials
              </Link>
              <button
                onClick={handleLogout}
                className="pv-btn pv-btn-danger"
                style={{ marginTop: '0.5rem', width: '100%', height: '2.5rem' }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>logout</span>
                Sign Out
              </button>
            </nav>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <Link to="/login" onClick={closeMenu} className="pv-btn pv-btn-outline" style={{ height: '2.5rem' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>login</span>
                Sign In
              </Link>
              <Link to="/register" onClick={closeMenu} className="pv-btn pv-btn-primary" style={{ height: '2.5rem' }}>
                Create Free Account
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
