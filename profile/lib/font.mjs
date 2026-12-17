import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FONT_DIR = path.join(ROOT_DIR, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');

let regularBufPromise = null;
let boldBufPromise = null;

async function loadFonts() {
  if (!regularBufPromise) {
    regularBufPromise = fs.readFile(path.join(FONT_DIR, 'jetbrains-mono-latin-400-normal.woff2'));
  }
  if (!boldBufPromise) {
    boldBufPromise = fs.readFile(path.join(FONT_DIR, 'jetbrains-mono-latin-700-normal.woff2'));
  }
  return Promise.all([regularBufPromise, boldBufPromise]);
}

/**
 * Subset JetBrains Mono (400 and 700) to only the characters used in a single SVG card.
 */
export async function buildEmbeddedFontCss(textUsed) {
  const [regularBuf, boldBuf] = await loadFonts();
  const uniqueChars = Array.from(new Set(`${textUsed} 0123456789.-`)).join('');

  const [subRegular, subBold] = await Promise.all([
    subsetFont(regularBuf, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(boldBuf, uniqueChars, { targetFormat: 'woff2' })
  ]);

  return [
    `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${subRegular.toString('base64')}') format('woff2'); }`,
    `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 700; src: url('data:font/woff2;base64,${subBold.toString('base64')}') format('woff2'); }`
  ].join('\n');
}
