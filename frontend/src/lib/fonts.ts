import localFont from 'next/font/local';

/** Loaded with the page, next to a system font of the same width, so text doesn't move when it arrives */
const text = localFont({
  src: '../../node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-text',
});

/** The same font again, only for signs that the first file doesn't have, like ₹ */
const rupee = localFont({
  src: '../../node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-ext-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-rupee',
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0100-02BA, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C0' }],
});

export const fonts = `${text.variable} ${rupee.variable}`;
