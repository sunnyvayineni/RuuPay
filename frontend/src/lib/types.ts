export type Person = { id: number; fullName: string; payId: string };

export type Profile = Person & { email: string; phone: string | null; signInCode: boolean; recoveryCode: boolean };

export type BillerKind = 'MOBILE' | 'ELECTRICITY' | 'WATER' | 'GAS' | 'INTERNET' | 'TV';

export type Biller = Person & { billerKind: BillerKind };

export type Wallet = { balance: number; paidToday: number; dailyLimit: number };

export type LedgerEntry = {
  no: number;
  reference: string;
  kind: 'CREDIT' | 'DEBIT';
  amount: number;
  /** After this entry */
  balance: number;
  note: string | null;
  hash: string;
  createdAt: string;
};

export type Payment = {
  reference: string;
  senderId: number;
  senderName: string;
  recipientId: number;
  recipientName: string;
  amount: number;
  note: string | null;
  status: 'COMPLETED' | 'FAILED';
  failureReason: string | null;
  createdAt: string;
};

export type MoneyRequest = {
  id: number;
  requesterId: number;
  requesterName: string;
  payerId: number;
  payerName: string;
  amount: number;
  note: string | null;
  status: 'OPEN' | 'PAID' | 'DECLINED' | 'CANCELLED';
  createdAt: string;
};

export type Notice = {
  id: number;
  kind: 'RECEIVED' | 'REQUESTED' | 'DECLINED' | 'SIGNED_IN' | 'PASSWORD_CHANGED' | 'PIN_CHANGED';
  /** A person or a device */
  name: string;
  amount: number | null;
  note: string | null;
  createdAt: string;
  unread: boolean;
};

export type Session = { id: number; device: string; createdAt: string; lastUsedAt: string; current: boolean };
