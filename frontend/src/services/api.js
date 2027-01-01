const GATEWAY_URL = '';

export const getAuthToken = () => localStorage.getItem('payvault_token');

export const getCurrentUser = () => {
  const userStr = localStorage.getItem('payvault_user');
  if (!userStr) return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
};

export const setAuthSession = (token, user) => {
  localStorage.setItem('payvault_token', token);
  localStorage.setItem('payvault_user', JSON.stringify(user));
};

export const clearAuthSession = () => {
  localStorage.removeItem('payvault_token');
  localStorage.removeItem('payvault_user');
};

export const decodeJwt = (token) => {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

export const verifySha256Checksum = async (entryId, walletId, txRef, type, amount, balanceAfter, prevHash) => {
  const payload = `${entryId}:${walletId}:${txRef}:${type}:${parseFloat(amount).toFixed(4)}:${parseFloat(balanceAfter).toFixed(4)}:${prevHash || 'GENESIS'}`;
  const msgUint8 = new TextEncoder().encode(payload);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
};

const request = async (endpoint, options = {}) => {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${GATEWAY_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type');
  let data = null;
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const errorMsg = (data && data.error) || (data && data.message) || `Request failed with status ${response.status}`;
    if (response.status === 401 && token) {
      // The session ended: sign in again
      clearAuthSession();
      window.location.assign('/login');
    }
    const error = new Error(errorMsg);
    error.status = response.status;
    throw error;
  }

  return data;
};

export const api = {
  // Auth & Profile
  register: (payload) => request('/api/users/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/api/users/login', { method: 'POST', body: JSON.stringify(payload) }),
  verifyPin: (challengeToken, pin) =>
    request('/api/users/2fa/verify', { method: 'POST', body: JSON.stringify({ challengeToken, pin }) }),
  getProfile: () => request('/api/users/profile'),
  getUserById: (userId) => request(`/api/users/${userId}`),
  searchUsers: (query) => request(`/api/users/lookup?query=${encodeURIComponent(query)}`),

  // Wallet
  getWallet: (userId) => request(`/api/wallets/user/${userId}`),
  deposit: (userId, amount, description, reference) =>
    request('/api/wallets/deposit', {
      method: 'POST',
      body: JSON.stringify({ userId, amount: parseFloat(amount), description, reference }),
    }),
  withdraw: (userId, amount, description, reference) =>
    request('/api/wallets/withdraw', {
      method: 'POST',
      body: JSON.stringify({ userId, amount: parseFloat(amount), description, reference }),
    }),

  // Transactions
  transfer: (payload) =>
    request('/api/transactions/transfer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getUserTransactions: (userId) => request(`/api/transactions/user/${userId}`),
  getTransaction: (ref) => request(`/api/transactions/${ref}`),

  // Financial Ledger
  getWalletLedger: (walletId) => request(`/api/ledger/wallet/${walletId}`),
  getRecentLedger: () => request('/api/ledger/recent'),

  // Public numbers for the home page. A service that does not answer counts as DOWN.
  getSystemStatus: async () => {
    const count = (path) =>
      request(path)
        .then((data) => data.count)
        .catch(() => null);
    const [users, transactions, ledgerRecords] = await Promise.all([
      count('/api/users/count'),
      count('/api/transactions/count'),
      count('/api/ledger/count'),
    ]);
    return { users, transactions, ledgerRecords };
  },
};
