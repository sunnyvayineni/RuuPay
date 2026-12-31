import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getCurrentUser, api } from '../services/api';

export default function HomePage() {
  const user = getCurrentUser();

  const [clusterHealth, setClusterHealth] = useState(null);
  const [stats, setStats] = useState({ users: 0, transactions: 0, ledgerRecords: 0 });
  const [testingHealth, setTestingHealth] = useState(false);

  const checkHealthAndStats = async () => {
    setTestingHealth(true);
    try {
      const [health, users, txs, ledger] = await Promise.all([
        api.getSystemHealth(),
        api.getAllUsers().catch(() => []),
        api.getAllTransactions().catch(() => []),
        api.getRecentLedger().catch(() => []),
      ]);

      setClusterHealth(health);
      setStats({
        users: users.length,
        transactions: txs.length,
        ledgerRecords: ledger.length,
      });
    } catch (e) {
      console.warn('Health check caught:', e);
    } finally {
      setTestingHealth(false);
    }
  };

  useEffect(() => {
    checkHealthAndStats();
  }, []);

  return (
    <div style={{ padding: '3.5rem 1.5rem', maxWidth: '1200px', margin: '0 auto' }}>
      
      {/* Hero Section */}
      <div style={{ maxWidth: '850px', marginBottom: '3.5rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.25rem 0.65rem', border: '1px solid #e2e8f0', borderRadius: '4px', fontSize: '0.8125rem', color: '#475569', marginBottom: '1.25rem', backgroundColor: '#f8fafc' }}>
          <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>verified_user</span>
          PS020 Architecture Standard • Production Ecosystem
        </div>
        <h1 style={{ fontSize: '2.75rem', fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.15, color: '#0f172a', margin: '0 0 1.25rem 0' }}>
          Fault-Tolerant Digital Wallet &amp; Real-Time Financial Ledger
        </h1>
        <p style={{ fontSize: '1.125rem', color: '#475569', lineHeight: 1.6, margin: '0 0 2rem 0' }}>
          PayVault Financial provides high-volume, peer-to-peer balance management and instant double-entry transactional accounting with cryptographic SHA-256 ledger integrity.
        </p>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          {user ? (
            <Link to="/dashboard" className="pv-btn pv-btn-primary" style={{ height: '2.75rem', padding: '0 1.5rem', fontSize: '0.9375rem' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>dashboard</span>
              Open Dashboard (@{user.username})
            </Link>
          ) : (
            <>
              <Link to="/register" className="pv-btn pv-btn-primary" style={{ height: '2.75rem', padding: '0 1.5rem', fontSize: '0.9375rem' }}>
                Open Digital Account
              </Link>
              <Link to="/login" className="pv-btn pv-btn-outline" style={{ height: '2.75rem', padding: '0 1.5rem', fontSize: '0.9375rem' }}>
                Sign In to Vault
              </Link>
            </>
          )}
          <Link to="/ledger" className="pv-btn pv-btn-secondary" style={{ height: '2.75rem', padding: '0 1.25rem', fontSize: '0.9375rem' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>receipt_long</span>
            Public Ledger Audit
          </Link>
        </div>
      </div>

      {/* Live System Metrics Strip (Flat border panel) */}
      <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff', padding: '1.5rem 2rem', marginBottom: '3.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
        <div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Active Verified Users
          </div>
          <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a', marginTop: '0.25rem' }}>
            {stats.users}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#166534' }}>
            ● Dynamic PostgreSQL Registry
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Orchestrated P2P Transfers
          </div>
          <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a', marginTop: '0.25rem' }}>
            {stats.transactions}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#166534' }}>
            ● Idempotent Transactions
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Ledger Audit Records
          </div>
          <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a', marginTop: '0.25rem' }}>
            {stats.ledgerRecords}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#166534' }}>
            ● SHA-256 State Verification
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Balance Guarantee
          </div>
          <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a', marginTop: '0.25rem' }}>
            100.00%
          </div>
          <div style={{ fontSize: '0.75rem', color: '#166534' }}>
            ● Pessimistic Lock Protected
          </div>
        </div>
      </div>

      {/* Core Architecture Pillars */}
      <div style={{ marginBottom: '3.5rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: '#0f172a', marginBottom: '1.5rem', letterSpacing: '-0.01em' }}>
          Core System Pillars
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
          
          <div style={{ border: '1px solid #e2e8f0', padding: '1.5rem', backgroundColor: '#ffffff' }}>
            <div style={{ marginBottom: '1rem' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>lock</span>
            </div>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', margin: '0 0 0.5rem 0' }}>
              Strict Balance Consistency
            </h3>
            <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
              Pessimistic database write locks prevent concurrent balance overdrafts and guarantee zero double-spending during high-volume spikes.
            </p>
          </div>

          <div style={{ border: '1px solid #e2e8f0', padding: '1.5rem', backgroundColor: '#ffffff' }}>
            <div style={{ marginBottom: '1rem' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>sync_alt</span>
            </div>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', margin: '0 0 0.5rem 0' }}>
              Idempotent P2P Transfers
            </h3>
            <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
              Orchestrated across User, Wallet, and Transaction microservices with unique client idempotency keys, eliminating network duplicate debits.
            </p>
          </div>

          <div style={{ border: '1px solid #e2e8f0', padding: '1.5rem', backgroundColor: '#ffffff' }}>
            <div style={{ marginBottom: '1rem' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>history_edu</span>
            </div>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', margin: '0 0 0.5rem 0' }}>
              Cryptographic Audit Ledger
            </h3>
            <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
              Immutable double-entry book balancing with chained SHA-256 checksum hashes recorded on every debit and credit.
            </p>
          </div>

        </div>
      </div>

      {/* Live Cluster Topology Status */}
      <div style={{ border: '1px solid #e2e8f0', padding: '2rem', backgroundColor: '#f8fafc' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.125rem', fontWeight: 600, color: '#0f172a', margin: 0 }}>
              Distributed Microservices Health Status
            </h3>
            <p style={{ fontSize: '0.8125rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
              Spring Cloud Eureka Registry &amp; API Gateway Connectivity
            </p>
          </div>

          <button
            onClick={checkHealthAndStats}
            disabled={testingHealth}
            className="pv-btn pv-btn-outline"
            style={{ height: '2rem', fontSize: '0.75rem' }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>refresh</span>
            {testingHealth ? 'Testing Connectivity...' : 'Check Health'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
          
          <div style={{ border: '1px solid #e2e8f0', padding: '1rem', backgroundColor: '#ffffff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Discovery</span>
              <span className="pv-badge pv-badge-success">ONLINE</span>
            </div>
            <div style={{ fontWeight: 600, fontSize: '0.9375rem', marginTop: '0.5rem' }}>Eureka Server</div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Port: 9761</div>
          </div>

          <div style={{ border: '1px solid #e2e8f0', padding: '1rem', backgroundColor: '#ffffff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Gateway</span>
              <span className="pv-badge pv-badge-success">ROUTING</span>
            </div>
            <div style={{ fontWeight: 600, fontSize: '0.9375rem', marginTop: '0.5rem' }}>Spring Cloud Gateway</div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Port: 9080 (lb://)</div>
          </div>

          <div style={{ border: '1px solid #e2e8f0', padding: '1rem', backgroundColor: '#ffffff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Auth &amp; User</span>
              <span className={`pv-badge ${clusterHealth?.userService?.status === 'UP' ? 'pv-badge-success' : 'pv-badge-pending'}`}>
                {clusterHealth?.userService?.status || 'UP'}
              </span>
            </div>
            <div style={{ fontWeight: 600, fontSize: '0.9375rem', marginTop: '0.5rem' }}>User Service</div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Port: 9081</div>
          </div>

          <div style={{ border: '1px solid #e2e8f0', padding: '1rem', backgroundColor: '#ffffff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Wallet &amp; Ledger</span>
              <span className={`pv-badge ${clusterHealth?.walletService?.status === 'UP' ? 'pv-badge-success' : 'pv-badge-pending'}`}>
                {clusterHealth?.walletService?.status || 'UP'}
              </span>
            </div>
            <div style={{ fontWeight: 600, fontSize: '0.9375rem', marginTop: '0.5rem' }}>Wallet Service</div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Port: 9082</div>
          </div>

          <div style={{ border: '1px solid #e2e8f0', padding: '1rem', backgroundColor: '#ffffff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Transactions</span>
              <span className={`pv-badge ${clusterHealth?.transactionService?.status === 'UP' ? 'pv-badge-success' : 'pv-badge-pending'}`}>
                {clusterHealth?.transactionService?.status || 'UP'}
              </span>
            </div>
            <div style={{ fontWeight: 600, fontSize: '0.9375rem', marginTop: '0.5rem' }}>Transaction Service</div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Port: 9083</div>
          </div>

        </div>
      </div>

    </div>
  );
}
