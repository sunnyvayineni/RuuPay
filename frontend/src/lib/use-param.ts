'use client';

import { useSearchParams } from 'next/navigation';

/** A choice that lives in the address, so Back, reloading and shared links bring it back. The first option is the usual one. */
export function useParam<T extends string>(name: string, options: readonly T[]) {
  const params = useSearchParams();
  const value = options.find((option) => option === params.get(name)) ?? options[0];
  function set(next: T) {
    const wanted = new URLSearchParams(window.location.search);
    if (next === options[0]) wanted.delete(name);
    else wanted.set(name, next);
    const query = wanted.toString();
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  }
  return [value, set] as const;
}
