'use client';

import { useState } from 'react';

/** The value, or the last one there was. A window needs it for the moment in which it slides away. */
export function useLast<T>(value: T | null) {
  const [last, setLast] = useState(value);
  if (value && value !== last) setLast(value);
  return value ?? last;
}
