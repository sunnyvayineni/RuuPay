import { money } from './format';
import type { Notice } from './types';

/** What a notification says, in the list and when it arrives */
export function noticeTitle({ kind, name, amount }: Pick<Notice, 'kind' | 'name' | 'amount'>) {
  const sum = money(amount ?? 0);
  switch (kind) {
    case 'RECEIVED':
      return `${sum} received from ${name}`;
    case 'REQUESTED':
      return `${name} requested ${sum}`;
    case 'DECLINED':
      return `${name} declined your request for ${sum}`;
    case 'SIGNED_IN':
      return `New sign-in from ${name}`;
    case 'PASSWORD_CHANGED':
      return 'Your password was changed';
    case 'PIN_CHANGED':
      return 'Your payment PIN was changed';
  }
}
