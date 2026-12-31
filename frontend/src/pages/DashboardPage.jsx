import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getCurrentUser, api } from '../services/api';

export default function DashboardPage() {
  const navigate = useNavigate();
  const user = getCurrentUser();

  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [ledgerEntries, setLedgerEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [filterType, setFilterType] = useState('ALL'); // ALL, SENT, RECEIVED
  const [selectedTx, setSelectedTx] = useState(null);

  const loadData = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const walletData = await api.getWallet(user.id);
      setWallet(walletData);

      const [txList, ledgerList] = await Promise.all([
        api.getUserTransactions(user.id).catch(() => []),
        walletData?.id ? api.getWalletLedger(walletData.id).catch(() => []) : [],
      ]);

      setTransactions(txList);
      setLedgerEntries(ledgerList);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCopyAccount = () => {
    if (wallet?.accountNumber) {
      navigator.clipboard.writeText(wallet.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const filteredTransactions = transactions.filter((tx) => {
    const isSender = Number(tx.senderUserId) === Number(user?.id);
    if (filterType === 'SENT') return isSender;
    if (filterType === 'RECEIVED') return !isSender;
    return true;
  });

  if (!user) return null;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      
      {/* Header Overview */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 0.25rem 0', color: '#0f172a' }}>
            Account Dashboard
          </h1>
          <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>
            Welcome back, <span style={{ fontWeight: 600, color: '#0f172a' }}>{user.fullName || user.username}</span>
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={loadData} className="pv-btn pv-btn-outline" title="Refresh data">
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>refresh</span>
            Sync
          </button>
          <Link to="/transfer" className="pv-btn pv-btn-primary">
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>send</span>
            Transfer Funds
          </Link>
        </div>
      </div>

      {error && (
        <div className="pv-alert pv-alert-error">
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>error</span>
          <div>{error}</div>
        </div>
      )}

      {/* Balance and Account Key Metrics (Flat 1px border panels - No card shadow) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
        
        {/* Available Balance Panel */}
        <div style={{ border: '1px solid #e2e8f0', padding: '1.75rem', backgroundColor: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Real-Time Available Balance
            </span>
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>account_balance_wallet</span>
          </div>

          <div style={{ fontSize: '2.25rem', fontWeight: 700, color: '#0f172a', letterSpacing: '-0.03em', fontFamily: 'var(--font-mono)' }}>
            ₹{wallet ? Number(wallet.balance).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
            <span style={{ fontSize: '1rem', fontWeight: 500, color: '#64748b', marginLeft: '0.5rem' }}>
              {wallet ? wallet.currency : 'INR'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className={`pv-badge ${wallet?.status === 'ACTIVE' ? 'pv-badge-success' : 'pv-badge-pending'}`}>
              STATUS: {wallet?.status || 'INITIALIZING'}
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Link to="/wallet" className="pv-btn pv-btn-outline" style={{ height: '1.875rem', fontSize: '0.75rem', padding: '0 0.5rem' }}>
                + Deposit
              </Link>
              <Link to="/wallet" className="pv-btn pv-btn-outline" style={{ height: '1.875rem', fontSize: '0.75rem', padding: '0 0.5rem' }}>
                - Withdraw
              </Link>
            </div>
          </div>
        </div>

        {/* Account Identification Panel */}
        <div style={{ border: '1px solid #e2e8f0', padding: '1.75rem', backgroundColor: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Vault Account Details
            </span>
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>badge</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="font-mono" style={{ fontSize: '1.125rem', fontWeight: 600, color: '#0f172a' }}>
              {wallet?.accountNumber || 'PV-WAL-PENDING'}
            </div>
            {wallet?.accountNumber && (
              <button
                onClick={handleCopyAccount}
                style={{ background: 'none', border: '1px solid #cbd5e1', padding: '0.2rem 0.4rem', fontSize: '0.7rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', borderRadius: '2px', color: '#334155' }}
                title="Copy Account Number"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>
                  {copied ? 'check' : 'content_copy'}
                </span>
                {copied ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>

          <div style={{ marginTop: '0.75rem', fontSize: '0.8125rem', color: '#64748b' }}>
            Linked User ID: <span className="font-mono" style={{ color: '#0f172a', fontWeight: 600 }}>{user.id}</span>
          </div>
          <div style={{ fontSize: '0.8125rem', color: '#64748b' }}>
            Primary Email: <span style={{ color: '#0f172a' }}>{user.email}</span>
          </div>
        </div>

      </div>

      {/* Two Column Section: Recent Transfers & Ledger Audit Log */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(480px, 1fr))', gap: '2rem' }}>
        
        {/* Recent Transactions */}
        <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', margin: 0 }}>
                Recent Transfers
              </h2>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Peer-to-peer settlement history</span>
            </div>

            {/* Filter Buttons */}
            <div style={{ display: 'flex', border: '1px solid #e2e8f0' }}>
              {['ALL', 'SENT', 'RECEIVED'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilterType(f)}
                  style={{
                    border: 'none',
                    padding: '0.25rem 0.5rem',
                    fontSize: '0.7rem',
                    fontWeight: filterType === f ? 600 : 400,
                    backgroundColor: filterType === f ? '#0f172a' : '#ffffff',
                    color: filterType === f ? '#ffffff' : '#64748b',
                    cursor: 'pointer',
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.875rem' }}>
              Loading transactions...
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '32px', marginBottom: '0.5rem' }}>swap_horiz</span>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.875rem' }}>No transactions match this filter.</p>
              <Link to="/transfer" className="pv-btn pv-btn-outline" style={{ height: '2rem', fontSize: '0.75rem' }}>
                Make a Transfer
              </Link>
            </div>
          ) : (
            <table className="pv-table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Counterparty</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.slice(0, 8).map((tx) => {
                  const isSender = Number(tx.senderUserId) === Number(user.id);
                  return (
                    <tr key={tx.id || tx.transactionRef}>
                      <td className="font-mono" style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {tx.transactionRef}
                      </td>
                      <td>
                        <span style={{ fontWeight: 500 }}>
                          {isSender ? `To: @${tx.recipientUsername || tx.recipientUserId}` : `From: @${tx.senderUsername || tx.senderUserId}`}
                        </span>
                      </td>
                      <td className="font-mono" style={{ fontWeight: 600, color: isSender ? '#991b1b' : '#166534' }}>
                        {isSender ? '-' : '+'}₹{Number(tx.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td>
                        <span className={`pv-badge ${tx.status === 'COMPLETED' ? 'pv-badge-success' : tx.status === 'PENDING' ? 'pv-badge-pending' : 'pv-badge-failed'}`}>
                          {tx.status}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => setSelectedTx(tx)}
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
          )}
        </div>

        {/* Recent Ledger Entries */}
        <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', margin: 0 }}>
                Immutable Ledger
              </h2>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>SHA-256 Double-Entry Book</span>
            </div>
            <Link to="/ledger" style={{ fontSize: '0.8125rem', color: '#0f172a', fontWeight: 500, textDecoration: 'none' }}>
              Full Audit Trail &rarr;
            </Link>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.875rem' }}>
              Querying ledger entries...
            </div>
          ) : ledgerEntries.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '32px', marginBottom: '0.5rem' }}>receipt_long</span>
              <p style={{ margin: 0, fontSize: '0.875rem' }}>No ledger audit entries for this wallet.</p>
            </div>
          ) : (
            <table className="pv-table">
              <thead>
                <tr>
                  <th>Entry ID</th>
                  <th>Type</th>
                  <th>Delta</th>
                  <th>Balance After</th>
                </tr>
              </thead>
              <tbody>
                {ledgerEntries.slice(0, 8).map((entry) => (
                  <tr key={entry.id || entry.entryId}>
                    <td className="font-mono" style={{ fontSize: '0.75rem' }}>
                      {entry.entryId}
                    </td>
                    <td>
                      <span className={`pv-badge ${entry.entryType === 'CREDIT' ? 'pv-badge-success' : 'pv-badge-failed'}`}>
                        {entry.entryType}
                      </span>
                    </td>
                    <td className="font-mono" style={{ fontWeight: 500 }}>
                      {entry.entryType === 'CREDIT' ? '+' : '-'}₹{Number(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="font-mono" style={{ fontWeight: 600, color: '#0f172a' }}>
                      ₹{Number(entry.balanceAfter).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

      </div>

      {/* Transaction Details Modal */}
      {selectedTx && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 100 }}>
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', maxWidth: '540px', width: '100%', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600, color: '#0f172a' }}>
                Transaction Details
              </h3>
              <button
                onClick={() => setSelectedTx(null)}
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>close</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.8125rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Reference ID:</span>
                <span className="font-mono" style={{ fontWeight: 600 }}>{selectedTx.transactionRef}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Status:</span>
                <span className={`pv-badge ${selectedTx.status === 'COMPLETED' ? 'pv-badge-success' : 'pv-badge-failed'}`}>
                  {selectedTx.status}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Sender:</span>
                <span>@{selectedTx.senderUsername || selectedTx.senderUserId}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Recipient:</span>
                <span>@{selectedTx.recipientUsername || selectedTx.recipientUserId}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Amount:</span>
                <span className="font-mono" style={{ fontWeight: 700, fontSize: '0.9375rem' }}>₹{Number(selectedTx.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Description / Memo:</span>
                <span>{selectedTx.description || '-'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Idempotency Key:</span>
                <span className="font-mono" style={{ fontSize: '0.7rem' }}>{selectedTx.idempotencyKey || '-'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Sender Debit Ledger:</span>
                <span className="font-mono">{selectedTx.senderDebitLedgerId || '-'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Recipient Credit Ledger:</span>
                <span className="font-mono">{selectedTx.recipientCreditLedgerId || '-'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Created Timestamp:</span>
                <span>{selectedTx.createdAt ? new Date(selectedTx.createdAt).toLocaleString() : '-'}</span>
              </div>
            </div>

            <button
              onClick={() => setSelectedTx(null)}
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
