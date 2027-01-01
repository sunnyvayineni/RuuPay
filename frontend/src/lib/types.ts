export type Profile = {
  id: number;
  username: string;
  email: string;
  fullName: string;
  phone: string | null;
  payId: string;
  paymentPinSet: boolean | null;
  twoFactorEnabled: boolean | null;
  createdAt: string;
};

export type Person = Pick<Profile, 'id' | 'username' | 'fullName' | 'payId'>;

export type BillerKind = 'MOBILE' | 'ELECTRICITY' | 'WATER' | 'GAS' | 'INTERNET' | 'TV';

export type Biller = Person & { billerKind: BillerKind };

export type Wallet = {
  id: number;
  accountNumber: string;
  balance: number;
  currency: string;
  status: string;
};

export type LedgerEntry = {
  id: number;
  entryId: string;
  walletId: number;
  transactionRef: string;
  entryType: 'CREDIT' | 'DEBIT';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string | null;
  checksumHash: string;
  timestamp: string;
};

export type Payment = {
  id: number;
  transactionRef: string;
  senderUserId: number;
  senderName: string;
  recipientUserId: number;
  recipientName: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED';
  description: string | null;
  failureReason: string | null;
  createdAt: string;
};

export type WalletChange = {
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  balance: number;
  reference: string;
  description: string | null;
};

export type MoneyRequest = {
  id: number;
  requesterId: number;
  requesterName: string;
  payerId: number;
  payerName: string;
  amount: number;
  note: string | null;
  status: 'OPEN' | 'PAYING' | 'PAID' | 'DECLINED' | 'CANCELLED';
  createdAt: string;
};

export type Notice = { type: 'REQUESTED' | 'DECLINED' | 'CANCELLED'; name: string; amount: number };

export type LoginAnswer = { twoFactorRequired: boolean; challengeToken: string | null };
