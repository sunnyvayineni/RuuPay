import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser, api } from '../services/api';

export default function WalletPage() {
  const navigate = useNavigate();
  const user = getCurrentUser();

  const [wallet, setWallet] = useState(null);
  const [activeTab, setActiveTab] = useState('deposit'); // deposit or withdraw
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [reference, setReference] = useState(() => crypto.randomUUID());
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [feedback, setFeedback] = useState({ type: null, message: null });
  const [ledgerEntries, setLedgerEntries] = useState([]);
  const [ledgerSearch, setLedgerSearch] = useState('');

  const fetchWallet = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setFetching(true);
    try {
      const w = await api.getWallet(user.id);
      setWallet(w);
      if (w?.id) {
        const entries = await api.getWalletLedger(w.id);
        setLedgerEntries(entries);
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to fetch wallet data' });
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    fetchWallet();
  }, []);

  const handleQuickAmount = (val) => {
    setAmount(val.toString());
  };

  const handleTransaction = async (e) => {
    e.preventDefault();
    setFeedback({ type: null, message: null });
    setLoading(true);

    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid positive amount' });
      setLoading(false);
      return;
    }

    try {
      let updatedWallet;
      if (activeTab === 'deposit') {
        updatedWallet = await api.deposit(user.id, val, description || 'Manual Account Deposit', reference);
        setFeedback({ type: 'success', message: `Successfully deposited ₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })} INR into your wallet` });
      } else {
        updatedWallet = await api.withdraw(user.id, val, description || 'Manual Account Withdrawal', reference);
        setFeedback({ type: 'success', message: `Successfully withdrew ₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })} INR from your wallet` });
      }
      setReference(crypto.randomUUID());
      setWallet(updatedWallet);
      setAmount('');
      setDescription('');
      if (updatedWallet?.id) {
        const entries = await api.getWalletLedger(updatedWallet.id);
        setLedgerEntries(entries);
      }
    } catch (err) {
      // After a clear no, the next try is a new request. Otherwise it may have worked, so it keeps its reference.
      if (err.status === 400) setReference(crypto.randomUUID());
      setFeedback({ type: 'error', message: err.message || 'Operation failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadStatement = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(ledgerEntries, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `rupeepay_statement_${wallet?.accountNumber || 'wallet'}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const filteredLedger = ledgerEntries.filter((e) => {
    if (!ledgerSearch) return true;
    const term = ledgerSearch.toLowerCase();
    return (
      (e.entryId && e.entryId.toLowerCase().includes(term)) ||
      (e.transactionRef && e.transactionRef.toLowerCase().includes(term)) ||
      (e.description && e.description.toLowerCase().includes(term))
    );
  });

  if (!user) return null;

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      
      {/* Title */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 0.25rem 0', color: '#0f172a' }}>
            Wallet Administration
          </h1>
          <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>
            Manage balance liquidity with guaranteed atomicity and immediate ledger entry reconciliation
          </p>
        </div>

        <button onClick={fetchWallet} className="pv-btn pv-btn-outline" title="Refresh">
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>refresh</span>
          Sync Balance
        </button>
      </div>

      {feedback.message && (
        <div className={`pv-alert ${feedback.type === 'success' ? 'pv-alert-success' : 'pv-alert-error'}`}>
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
            {feedback.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <div>{feedback.message}</div>
        </div>
      )}

      {/* Wallet Status Overview (Flat border panel) */}
      <div style={{ border: '1px solid #e2e8f0', padding: '1.5rem', backgroundColor: '#ffffff', marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem' }}>
        <div>
          <div style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Account Number
          </div>
          <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 600, color: '#0f172a', marginTop: '0.25rem' }}>
            {wallet?.accountNumber || 'RP-WAL-LOADING'}
          </div>
          <div style={{ fontSize: '0.8125rem', color: '#64748b', marginTop: '0.25rem' }}>
            Status: <span className="pv-badge pv-badge-success">{wallet?.status || 'ACTIVE'}</span>
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Current Ledger Balance
          </div>
          <div className="font-mono" style={{ fontSize: '2rem', fontWeight: 700, color: '#0f172a', marginTop: '0.25rem' }}>
            ₹{wallet ? Number(wallet.balance).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'} <span style={{ fontSize: '0.875rem', color: '#64748b' }}>INR</span>
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Optimistic Version: v{wallet?.version ?? 0}
          </div>
        </div>
      </div>

      {/* Operation Tabs: Deposit / Withdraw */}
      <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff', marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
          <button
            onClick={() => { setActiveTab('deposit'); setFeedback({ type: null, message: null }); }}
            style={{
              flex: 1,
              padding: '0.875rem',
              fontSize: '0.875rem',
              fontWeight: activeTab === 'deposit' ? 600 : 500,
              color: activeTab === 'deposit' ? '#0f172a' : '#64748b',
              backgroundColor: activeTab === 'deposit' ? '#ffffff' : 'transparent',
              border: 'none',
              borderBottom: activeTab === 'deposit' ? '2px solid #0f172a' : '2px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>add_circle</span>
            Deposit Liquidity
          </button>
          <button
            onClick={() => { setActiveTab('withdraw'); setFeedback({ type: null, message: null }); }}
            style={{
              flex: 1,
              padding: '0.875rem',
              fontSize: '0.875rem',
              fontWeight: activeTab === 'withdraw' ? 600 : 500,
              color: activeTab === 'withdraw' ? '#0f172a' : '#64748b',
              backgroundColor: activeTab === 'withdraw' ? '#ffffff' : 'transparent',
              border: 'none',
              borderBottom: activeTab === 'withdraw' ? '2px solid #0f172a' : '2px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>remove_circle</span>
            Withdraw Funds
          </button>
        </div>

        <div style={{ padding: '1.75rem' }}>
          <form onSubmit={handleTransaction} style={{ maxWidth: '520px' }}>
            
            {/* Quick Amount Chips */}
            <div style={{ marginBottom: '1rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginBottom: '0.35rem' }}>
                Preset Amounts:
              </span>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {[500, 1000, 2500, 5000, 10000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleQuickAmount(val)}
                    style={{
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#f8fafc',
                      padding: '0.25rem 0.65rem',
                      fontSize: '0.75rem',
                      borderRadius: '2px',
                      cursor: 'pointer',
                      color: '#334155',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    +₹{val.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: '#334155', marginBottom: '0.5rem' }}>
                Amount (INR / ₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                required
                className="pv-input font-mono"
              />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: '#334155', marginBottom: '0.5rem' }}>
                Reference / Memo (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={activeTab === 'deposit' ? 'e.g. UPI / NetBanking Top-up' : 'e.g. IMPS / Bank Withdrawal'}
                className="pv-input"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="pv-btn pv-btn-primary"
              style={{ width: '100%', height: '2.5rem' }}
            >
              {loading ? (
                <span>Executing Ledger Entry...</span>
              ) : activeTab === 'deposit' ? (
                <>
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>arrow_downward</span>
                  Confirm Deposit
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>arrow_upward</span>
                  Confirm Withdrawal
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Immutable Ledger for this Wallet */}
      <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', margin: 0 }}>
              Wallet Audit Trail
            </h2>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
              Double-entry book for Account {wallet?.accountNumber}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              placeholder="Search wallet ledger..."
              value={ledgerSearch}
              onChange={(e) => setLedgerSearch(e.target.value)}
              className="pv-input"
              style={{ width: '180px', height: '1.875rem', fontSize: '0.75rem' }}
            />
            {ledgerEntries.length > 0 && (
              <button
                onClick={handleDownloadStatement}
                className="pv-btn pv-btn-outline"
                style={{ height: '1.875rem', fontSize: '0.75rem', padding: '0 0.5rem' }}
                title="Export Statement"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>download</span>
                JSON
              </button>
            )}
          </div>
        </div>

        {fetching ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.875rem' }}>
            Fetching ledger...
          </div>
        ) : filteredLedger.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.875rem' }}>
            No ledger entries match search.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="pv-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Entry ID</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Balance Before</th>
                  <th>Balance After</th>
                  <th>SHA-256 Hash</th>
                </tr>
              </thead>
              <tbody>
                {filteredLedger.map((entry) => (
                  <tr key={entry.id || entry.entryId}>
                    <td style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      {entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString() : '-'}
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.75rem' }}>{entry.entryId}</td>
                    <td>
                      <span className={`pv-badge ${entry.entryType === 'CREDIT' ? 'pv-badge-success' : 'pv-badge-failed'}`}>
                        {entry.entryType}
                      </span>
                    </td>
                    <td className="font-mono" style={{ fontWeight: 600, color: entry.entryType === 'CREDIT' ? '#166534' : '#991b1b' }}>
                      {entry.entryType === 'CREDIT' ? '+' : '-'}₹{Number(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="font-mono">₹{Number(entry.balanceBefore).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="font-mono" style={{ fontWeight: 600 }}>₹{Number(entry.balanceAfter).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="font-mono" style={{ fontSize: '0.7rem', color: '#64748b' }} title={entry.checksumHash}>
                      {entry.checksumHash ? `${entry.checksumHash.substring(0, 12)}...` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
