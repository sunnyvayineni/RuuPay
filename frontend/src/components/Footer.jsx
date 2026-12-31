import React from 'react';

export default function Footer() {
  return (
    <footer style={{ borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc', padding: '2rem 1.5rem', marginTop: 'auto' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.875rem', color: '#0f172a' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>shield</span>
            PayVault Financial Architecture (9000-Series Ports)
          </div>
          <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.75rem', color: '#64748b' }}>
            Fault-Tolerant Distributed Digital Wallet &amp; Real-Time SHA-256 Cryptographic Ledger
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', fontSize: '0.75rem', color: '#64748b' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', backgroundColor: '#16a34a', borderRadius: '50%' }}></span>
            Eureka: 9761
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', backgroundColor: '#16a34a', borderRadius: '50%' }}></span>
            Gateway: 9080
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', backgroundColor: '#16a34a', borderRadius: '50%' }}></span>
            PostgreSQL: 5433
          </div>
        </div>
      </div>
    </footer>
  );
}
