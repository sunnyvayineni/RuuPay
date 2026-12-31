import React, { useState, useEffect } from 'react';
import { getCurrentUser, api, verifySha256Checksum } from '../services/api';

export default function LedgerPage() {
  const user = getCurrentUser();

  const [wallet, setWallet] = useState(null);
  const [entries, setEntries] = useState([]);
  const [viewScope, setViewScope] = useState('user'); // 'user' or 'system'
  const [entryTypeFilter, setEntryTypeFilter] = useState('ALL'); // ALL, CREDIT, DEBIT
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [verificationStatus, setVerificationStatus] = useState({});

  const loadLedger = async () => {
    setLoading(true);
    setError(null);
    try {
      if (viewScope === 'user' && user) {
        const w = await api.getWallet(user.id);
        setWallet(w);
        if (w?.id) {
          const list = await api.getWalletLedger(w.id);
          setEntries(list);
        }
      } else {
        const list = await api.getRecentLedger();
        setEntries(list);
      }
    } catch (err) {
      setError(err.message || 'Failed to load ledger records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedger();
  }, [viewScope]);

  const handleVerifyEntry = async (entry) => {
    // Newest first, so the entry before this one is the next in the list
    const previous = entries[entries.findIndex((e) => e.entryId === entry.entryId) + 1];
    const computed = await verifySha256Checksum(
      entry.entryId,
      entry.walletId,
      entry.transactionRef,
      entry.entryType,
      entry.amount,
      entry.balanceAfter,
      previous ? previous.checksumHash : 'GENESIS'
    );
    setVerificationStatus((prev) => ({
      ...prev,
      [entry.entryId]: computed === entry.checksumHash ? 'VALID' : 'INVALID',
    }));
  };

  const handleExportCSV = () => {
    if (!filteredEntries.length) return;
    const headers = ['Entry ID', 'Timestamp', 'Wallet ID', 'Tx Ref', 'Type', 'Amount', 'Balance Before', 'Balance After', 'SHA-256 Checksum', 'Description'];
    const rows = filteredEntries.map((e) => [
      e.entryId,
      e.timestamp || '',
      e.walletId,
      e.transactionRef,
      e.entryType,
      e.amount,
      e.balanceBefore,
      e.balanceAfter,
      e.checksumHash,
      `"${(e.description || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `payvault_ledger_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const filteredEntries = entries.filter((e) => {
    if (entryTypeFilter !== 'ALL' && e.entryType !== entryTypeFilter) {
      return false;
    }
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      (e.entryId && e.entryId.toLowerCase().includes(term)) ||
      (e.transactionRef && e.transactionRef.toLowerCase().includes(term)) ||
      (e.checksumHash && e.checksumHash.toLowerCase().includes(term)) ||
      (e.description && e.description.toLowerCase().includes(term))
    );
  });

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      
      {/* Title */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.15rem 0.5rem', border: '1px solid #e2e8f0', borderRadius: '2px', fontSize: '0.75rem', color: '#64748b', marginBottom: '0.5rem', backgroundColor: '#f8fafc' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>lock</span>
            DOUBLE-ENTRY AUDIT TRAIL
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 0.25rem 0', color: '#0f172a' }}>
            Real-Time Financial Ledger
          </h1>
          <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>
            Every balance modification generates a double-entry record that includes the hash of the one before it
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ border: '1px solid #e2e8f0', display: 'flex', backgroundColor: '#ffffff' }}>
            <button
              onClick={() => setViewScope('user')}
              disabled={!user}
              style={{
                padding: '0.375rem 0.75rem',
                fontSize: '0.8125rem',
                fontWeight: 500,
                border: 'none',
                backgroundColor: viewScope === 'user' ? '#0f172a' : 'transparent',
                color: viewScope === 'user' ? '#ffffff' : '#64748b',
                cursor: user ? 'pointer' : 'not-allowed',
              }}
            >
              My Account Ledger
            </button>
            {user?.role === 'ROLE_ADMIN' && (
            <button
              onClick={() => setViewScope('system')}
              style={{
                padding: '0.375rem 0.75rem',
                fontSize: '0.8125rem',
                fontWeight: 500,
                border: 'none',
                backgroundColor: viewScope === 'system' ? '#0f172a' : 'transparent',
                color: viewScope === 'system' ? '#ffffff' : '#64748b',
                cursor: 'pointer',
              }}
            >
              System-Wide Audit
            </button>
            )}
          </div>

          <button onClick={handleExportCSV} className="pv-btn pv-btn-outline" style={{ height: '2.125rem', fontSize: '0.75rem' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>download</span>
            Export CSV
          </button>

          <button onClick={loadLedger} className="pv-btn pv-btn-outline" style={{ height: '2.125rem' }} title="Reload ledger">
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="pv-alert pv-alert-error">
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>error</span>
          <div>{error}</div>
        </div>
      )}

      {/* Ledger Filter Bar */}
      <div style={{ border: '1px solid #e2e8f0', padding: '1rem', backgroundColor: '#ffffff', marginBottom: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        
        {/* Search */}
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flex: 1, minWidth: '240px' }}>
          <span className="material-symbols-outlined" style={{ fontSize: '20px', color: '#64748b' }}>search</span>
          <input
            type="text"
            placeholder="Search Entry ID, Tx Reference, Checksum, or Memo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pv-input"
            style={{ border: 'none', padding: 0 }}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', fontSize: '0.75rem' }}
            >
              Clear
            </button>
          )}
        </div>

        {/* Type Filter */}
        <div style={{ display: 'flex', border: '1px solid #e2e8f0' }}>
          {['ALL', 'CREDIT', 'DEBIT'].map((type) => (
            <button
              key={type}
              onClick={() => setEntryTypeFilter(type)}
              style={{
                border: 'none',
                padding: '0.25rem 0.6rem',
                fontSize: '0.75rem',
                fontWeight: entryTypeFilter === type ? 600 : 400,
                backgroundColor: entryTypeFilter === type ? '#0f172a' : '#ffffff',
                color: entryTypeFilter === type ? '#ffffff' : '#64748b',
                cursor: 'pointer',
              }}
            >
              {type === 'ALL' ? 'All Types' : type === 'CREDIT' ? 'Credits' : 'Debits'}
            </button>
          ))}
        </div>

      </div>

      {/* Ledger Table (Flat - No card container effects) */}
      <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0f172a' }}>
            {viewScope === 'user' ? `Account Entries: ${wallet?.accountNumber || 'All'}` : 'System Financial Ledger (Live Events)'}
          </span>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Total Records: {filteredEntries.length}
          </span>
        </div>

        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b', fontSize: '0.875rem' }}>
            Synchronizing ledger state with PostgreSQL...
          </div>
        ) : filteredEntries.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b', fontSize: '0.875rem' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '32px', marginBottom: '0.5rem' }}>receipt_long</span>
            <p style={{ margin: 0 }}>No matching ledger entries found.</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="pv-table">
              <thead>
                <tr>
                  <th>Entry ID</th>
                  <th>Timestamp</th>
                  <th>Wallet</th>
                  <th>Tx Ref</th>
                  <th>Type</th>
                  <th>Delta Amount</th>
                  <th>Balance Before</th>
                  <th>Balance After</th>
                  <th>SHA-256 Hash</th>
                  <th>Audit Integrity</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((e) => {
                  const verified = verificationStatus[e.entryId];
                  return (
                    <tr key={e.id || e.entryId}>
                      <td className="font-mono" style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0f172a' }}>
                        {e.entryId}
                      </td>
                      <td style={{ fontSize: '0.75rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {e.timestamp ? new Date(e.timestamp).toLocaleTimeString() : '-'}
                      </td>
                      <td className="font-mono" style={{ fontSize: '0.75rem' }}>
                        W-{e.walletId}
                      </td>
                      <td className="font-mono" style={{ fontSize: '0.75rem', color: '#475569' }}>
                        {e.transactionRef}
                      </td>
                      <td>
                        <span className={`pv-badge ${e.entryType === 'CREDIT' ? 'pv-badge-success' : 'pv-badge-failed'}`}>
                          {e.entryType}
                        </span>
                      </td>
                      <td className="font-mono" style={{ fontWeight: 600, color: e.entryType === 'CREDIT' ? '#166534' : '#991b1b', whiteSpace: 'nowrap' }}>
                        {e.entryType === 'CREDIT' ? '+' : '-'}₹{Number(e.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="font-mono" style={{ fontSize: '0.8125rem' }}>
                        ₹{Number(e.balanceBefore).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="font-mono" style={{ fontSize: '0.8125rem', fontWeight: 600 }}>
                        ₹{Number(e.balanceAfter).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="font-mono" style={{ fontSize: '0.7rem', color: '#64748b' }} title={e.checksumHash}>
                        {e.checksumHash ? `${e.checksumHash.substring(0, 10)}...` : '-'}
                      </td>
                      <td>
                        {viewScope === 'system' ? '–' : verified ? (
                          <span className={`pv-badge ${verified === 'VALID' ? 'pv-badge-success' : 'pv-badge-failed'}`} style={{ fontSize: '0.65rem' }}>
                            <span className="material-symbols-outlined" style={{ fontSize: '12px' }}>{verified === 'VALID' ? 'verified' : 'error'}</span>
                            {verified === 'VALID' ? 'VERIFIED' : 'CHANGED'}
                          </span>
                        ) : (
                          <button
                            onClick={() => handleVerifyEntry(e)}
                            style={{ background: 'none', border: '1px solid #cbd5e1', padding: '0.15rem 0.35rem', fontSize: '0.65rem', cursor: 'pointer', borderRadius: '2px', color: '#334155' }}
                          >
                            Verify Hash
                          </button>
                        )}
                      </td>
                      <td>
                        <button
                          onClick={() => setSelectedEntry(e)}
                          style={{ background: 'none', border: '1px solid #cbd5e1', padding: '0.2rem 0.4rem', fontSize: '0.7rem', cursor: 'pointer', borderRadius: '2px', color: '#334155' }}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ledger Entry Details Modal */}
      {selectedEntry && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 100 }}>
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', maxWidth: '600px', width: '100%', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600, color: '#0f172a' }}>
                Ledger Entry Audit Record
              </h3>
              <button
                onClick={() => setSelectedEntry(null)}
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>close</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.8125rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Ledger Entry ID:</span>
                <span className="font-mono" style={{ fontWeight: 600 }}>{selectedEntry.entryId}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Entry Type:</span>
                <span className={`pv-badge ${selectedEntry.entryType === 'CREDIT' ? 'pv-badge-success' : 'pv-badge-failed'}`}>
                  {selectedEntry.entryType}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Wallet ID:</span>
                <span className="font-mono">#{selectedEntry.walletId}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Transaction Reference:</span>
                <span className="font-mono">{selectedEntry.transactionRef}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Delta Amount:</span>
                <span className="font-mono" style={{ fontWeight: 700 }}>
                  {selectedEntry.entryType === 'CREDIT' ? '+' : '-'}₹{Number(selectedEntry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} INR
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Balance Before:</span>
                <span className="font-mono">₹{Number(selectedEntry.balanceBefore).toLocaleString('en-IN', { minimumFractionDigits: 2 })} INR</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Balance After:</span>
                <span className="font-mono" style={{ fontWeight: 600 }}>₹{Number(selectedEntry.balanceAfter).toLocaleString('en-IN', { minimumFractionDigits: 2 })} INR</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Description:</span>
                <span>{selectedEntry.description || '-'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Timestamp:</span>
                <span>{selectedEntry.timestamp ? new Date(selectedEntry.timestamp).toLocaleString() : '-'}</span>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', marginBottom: '0.25rem' }}>Cryptographic SHA-256 Checksum:</span>
                <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '0.5rem', wordBreak: 'break-all', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: '#0f172a' }}>
                  {selectedEntry.checksumHash}
                </div>
              </div>
            </div>

            <button
              onClick={() => setSelectedEntry(null)}
              className="pv-btn pv-btn-primary"
              style={{ width: '100%', marginTop: '1.5rem', height: '2.25rem' }}
            >
              Close
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
