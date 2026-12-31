import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser, api } from '../services/api';

export default function TransferPage() {
  const navigate = useNavigate();
  const user = getCurrentUser();

  const [wallet, setWallet] = useState(null);
  const [recipient, setRecipient] = useState('');
  const [recipientId, setRecipientId] = useState(null); // set when a person was picked from the list
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [availableUsers, setAvailableUsers] = useState([]);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [transferResult, setTransferResult] = useState(null);
  const [userTransactions, setUserTransactions] = useState([]);
  const [error, setError] = useState(null);

  const initPage = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    generateNewIdempotencyKey();

    try {
      const [w, txList] = await Promise.all([
        api.getWallet(user.id),
        api.getUserTransactions(user.id).catch(() => []),
      ]);
      setWallet(w);
      setUserTransactions(txList || []);
    } catch (err) {
      setError(err.message || 'Failed to initialize transfer view');
    }
  };

  const generateNewIdempotencyKey = () => {
    setIdempotencyKey('IDEM-' + crypto.randomUUID().toUpperCase());
  };

  useEffect(() => {
    initPage();
  }, []);

  // Suggest people while typing
  useEffect(() => {
    if (recipientId || recipient.trim().length < 3) {
      setAvailableUsers([]);
      return undefined;
    }
    let current = true;
    const timer = setTimeout(async () => {
      const found = await api.searchUsers(recipient.trim()).catch(() => []);
      if (current) setAvailableUsers(found.filter((u) => u.id !== user.id));
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [recipient, recipientId]);

  const handleQuickAmount = (val) => {
    if (val === 'MAX') {
      if (wallet?.balance) {
        setAmount(Number(wallet.balance).toFixed(2));
      }
    } else {
      setAmount(val.toString());
    }
  };

  const remainingBalance = () => {
    if (!wallet?.balance) return 0;
    const current = Number(wallet.balance);
    const sendAmt = parseFloat(amount) || 0;
    return Math.max(0, current - sendAmt);
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setError(null);
    setTransferResult(null);

    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) {
      setError('Please enter a valid positive transfer amount');
      return;
    }

    if (wallet && val > Number(wallet.balance)) {
      setError(`Insufficient balance. Current balance is ₹${Number(wallet.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })} INR`);
      return;
    }

    if (!recipient.trim()) {
      setError('Please specify a recipient username or email');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        senderUserId: user.id,
        recipientIdentifier: recipient.trim(),
        recipientUserId: recipientId,
        amount: val,
        idempotencyKey: idempotencyKey,
        description: description || 'Peer-to-peer funds transfer',
      };

      const result = await api.transfer(payload);
      setTransferResult(result);

      // Refresh wallet & transaction history
      const [updatedWallet, updatedTx] = await Promise.all([
        api.getWallet(user.id),
        api.getUserTransactions(user.id).catch(() => []),
      ]);
      setWallet(updatedWallet);
      setUserTransactions(updatedTx);

      setAmount('');
      setDescription('');
      setRecipient('');
      setRecipientId(null);
      generateNewIdempotencyKey();
    } catch (err) {
      setError(err.message || 'Transfer failed');
      // A refused payment is finished. After any other error the key stays the same, so trying again cannot pay twice.
      if (err.status === 400) generateNewIdempotencyKey();
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      
      {/* Title */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 0.25rem 0', color: '#0f172a' }}>
          Real-Time P2P Transfer
        </h1>
        <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>
          Send funds securely to any PayVault recipient with automatic distributed transaction orchestration
        </p>
      </div>

      {error && (
        <div className="pv-alert pv-alert-error">
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>error</span>
          <div>{error}</div>
        </div>
      )}

      {/* Success Notification */}
      {transferResult && (
        <div style={{ border: '1px solid #bbf7d0', backgroundColor: '#f0fdf4', padding: '1.5rem', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#166534', fontWeight: 600, fontSize: '1rem', marginBottom: '0.75rem' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>check_circle</span>
            {transferResult.status === 'PENDING' ? 'Payment is being processed. Reference:' : 'Transaction Successful! Reference:'} <span className="font-mono">{transferResult.transactionRef}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', fontSize: '0.8125rem', color: '#166534' }}>
            <div>
              <span style={{ color: '#15803d' }}>Recipient:</span> <strong>@{transferResult.recipientUsername || transferResult.recipientUserId}</strong>
            </div>
            <div>
              <span style={{ color: '#15803d' }}>Amount Transferred:</span> <strong>₹{Number(transferResult.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} INR</strong>
            </div>
            <div>
              <span style={{ color: '#15803d' }}>Sender Debit Ledger:</span> <span className="font-mono">{transferResult.senderDebitLedgerId || 'Pending'}</span>
            </div>
            <div>
              <span style={{ color: '#15803d' }}>Recipient Credit Ledger:</span> <span className="font-mono">{transferResult.recipientCreditLedgerId || 'Pending'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Form Box (Flat 1px border - No card container shadow) */}
      <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff', padding: '2rem', marginBottom: '2.5rem' }}>
        
        {/* Source Account Details */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Debiting Account
            </div>
            <div className="font-mono" style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.9375rem' }}>
              {wallet?.accountNumber || 'PV-WAL-...'}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Available Liquidity
            </div>
            <div className="font-mono" style={{ fontWeight: 700, color: '#0f172a', fontSize: '1.25rem' }}>
              ₹{wallet ? Number(wallet.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'} INR
            </div>
          </div>
        </div>

        <form onSubmit={handleTransfer} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          <div>
            <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: '#334155', marginBottom: '0.5rem' }}>
              Recipient (Username or Email)
            </label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => {
                setRecipient(e.target.value);
                setRecipientId(null);
              }}
              placeholder="e.g. bob or user@payvault.com"
              required
              className="pv-input"
            />

            {/* Quick Pick Available Users */}
            {availableUsers.length > 0 && (
              <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Did you mean:</span>
                {availableUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setRecipient(u.username);
                      setRecipientId(u.id);
                    }}
                    style={{
                      border: recipient === u.username ? '1px solid #0f172a' : '1px solid #cbd5e1',
                      backgroundColor: recipient === u.username ? '#0f172a' : '#f8fafc',
                      color: recipient === u.username ? '#ffffff' : '#334155',
                      padding: '0.2rem 0.5rem',
                      fontSize: '0.75rem',
                      borderRadius: '2px',
                      cursor: 'pointer',
                    }}
                  >
                    @{u.username} ({u.fullName || 'User'})
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label style={{ fontSize: '0.8125rem', fontWeight: 500, color: '#334155' }}>
                Transfer Amount (INR / ₹)
              </label>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Estimated Remaining: <strong className="font-mono" style={{ color: '#0f172a' }}>₹{remainingBalance().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
              </span>
            </div>

            {/* Preset Amount Chips in INR */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              {[100, 250, 500, 1000, 2500, 5000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleQuickAmount(val)}
                  style={{
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#f8fafc',
                    padding: '0.2rem 0.5rem',
                    fontSize: '0.75rem',
                    borderRadius: '2px',
                    cursor: 'pointer',
                    color: '#334155',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  ₹{val}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleQuickAmount('MAX')}
                style={{
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f8fafc',
                  padding: '0.2rem 0.5rem',
                  fontSize: '0.75rem',
                  borderRadius: '2px',
                  cursor: 'pointer',
                  color: '#334155',
                  fontWeight: 600,
                }}
              >
                Max Balance
              </button>
            </div>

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

          <div>
            <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: '#334155', marginBottom: '0.5rem' }}>
              Payment Purpose / Note (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Project invoice or dinner reimbursement"
              maxLength={140}
              className="pv-input"
            />
          </div>

          {/* Idempotency Key metadata with refresh button */}
          <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '0.75rem', fontSize: '0.75rem', color: '#64748b' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Transaction Idempotency Key:</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="font-mono" style={{ color: '#0f172a' }}>{idempotencyKey}</span>
                <button
                  type="button"
                  onClick={generateNewIdempotencyKey}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#0f172a' }}
                  title="Generate new key"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>autorenew</span>
                </button>
              </div>
            </div>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.7rem' }}>
              Guarantees exactly-once transfer execution even on network drops or retry attempts.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="pv-btn pv-btn-primary"
            style={{ width: '100%', height: '2.5rem', marginTop: '0.5rem' }}
          >
            {loading ? (
              <span>Orchestrating Transfer...</span>
            ) : (
              <>
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>send</span>
                Execute Instant P2P Transfer
              </>
            )}
          </button>
        </form>

      </div>

      {/* Quick Transfer Activity History */}
      <div style={{ border: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', margin: 0 }}>
            Recent Transfer History
          </h2>
        </div>

        {userTransactions.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.875rem' }}>
            No transfer activity yet.
          </div>
        ) : (
          <table className="pv-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tx Reference</th>
                <th>Counterparty</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {userTransactions.slice(0, 5).map((tx) => {
                const isSender = Number(tx.senderUserId) === Number(user.id);
                return (
                  <tr key={tx.id || tx.transactionRef}>
                    <td style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      {tx.createdAt ? new Date(tx.createdAt).toLocaleDateString() : '-'}
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.75rem' }}>{tx.transactionRef}</td>
                    <td>{isSender ? `@${tx.recipientUsername || tx.recipientUserId}` : `@${tx.senderUsername || tx.senderUserId}`}</td>
                    <td className="font-mono" style={{ fontWeight: 600, color: isSender ? '#991b1b' : '#166534' }}>
                      {isSender ? '-' : '+'}₹{Number(tx.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td>
                      <span className={`pv-badge ${tx.status === 'COMPLETED' ? 'pv-badge-success' : 'pv-badge-failed'}`}>
                        {tx.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

    </div>
  );
}
