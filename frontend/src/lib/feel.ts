/** A short buzz on phones that can do it */
export const buzz = (pattern: number | number[]) => {
  navigator.vibrate?.(pattern);
};
