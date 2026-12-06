// Patch the shipped Belay floorplan page (belay/floorplan/index.html) after every
// re-export. The export is a stock Floorplan viewer; this makes it part of
// jfournier.net and re-applies after each export, because the export
// regenerates the file from the repo's floorplan/index.html.
//
// What it does:
//   1. Dark default: the viewer ships defaulting to 'auto' (follows the
//      device). The site is dark, so the default becomes 'dark'. A visitor
//      who already picked Light keeps Light (localStorage wins).
//   2. Site palette: the dark :root variables are set to jfournier.net's
//      values (bg #0b0c0e, surface #121316, text #ededef, muted #c0c2c9,
//      link blue #5b9dff). The green "recent" highlight is left alone.
//   3. Readability: the smallest card text is bumped a notch (.desc 13 to
//      14px, .rpath 12 to 13px, connector labels 13 to 14px).
//
// CSP: two inline blocks change content here (the theme script and the main
// stylesheet), so their sha256 hashes change. This script prints the new
// hashes; copy them into _headers (BOTH the /* rule and the
// /belay/floorplan/* rule) and into the file's own <meta> CSP, which this
// script updates itself for the theme script.
//
// Usage: node belay/patch-floorplan.mjs [path/to/index.html]
//   Defaults to belay/floorplan/index.html next to this script.

import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), 'floorplan', 'index.html');
let html = readFileSync(file, 'utf8');

function once(haystack, needle, replacement, label) {
  const count = haystack.split(needle).length - 1;
  if (count !== 1) throw new Error(`${label}: expected 1 occurrence, found ${count}`);
  return haystack.replace(needle, replacement);
}

function sha256(s) {
  return createHash('sha256').update(s, 'utf8').digest('base64');
}

// --- 1. Dark default -------------------------------------------------------
html = once(html, "let mem = 'auto';", "let mem = 'dark';", 'theme default');

// --- 2. Site palette, inside the dark :root block only ----------------------
const rootStart = html.indexOf(':root {');
if (rootStart < 0) throw new Error('dark :root block not found');
const rootEnd = html.indexOf('}', rootStart);
let root = html.slice(rootStart, rootEnd);
root = once(root, '--bg: #0f0f0f; --bg-rgb: 15, 15, 15;', '--bg: #0b0c0e; --bg-rgb: 11, 12, 14;', '--bg');
root = once(root, '--surface: #191919;', '--surface: #121316;', '--surface');
root = once(root, '--text: #ececec;', '--text: #ededef;', '--text');
root = once(root, '--text-2: #b4b4b4;', '--text-2: #c0c2c9;', '--text-2');
root = once(root, '--k-http: #7aa7ff;', '--k-http: #5b9dff;', '--k-http');
html = html.slice(0, rootStart) + root + html.slice(rootEnd);

// --- 3. Readability: smallest card text up a notch -------------------------
html = once(html, '.desc { color: var(--text-2); font-size: 13px; line-height: 19px;', '.desc { color: var(--text-2); font-size: 14px; line-height: 20px;', '.desc size');
html = once(html, 'max-height: calc(var(--lines, 2) * 19px);', 'max-height: calc(var(--lines, 2) * 20px);', '.desc max-height');
html = once(html, '.rpath { font-family: var(--mono); font-size: 12px;', '.rpath { font-family: var(--mono); font-size: 13px;', '.rpath size');
html = once(html, '.card.connector .lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text-2); font-weight: 500; font-size: 13px;', '.card.connector .lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text-2); font-weight: 500; font-size: 14px;', 'connector label size');

// --- 4. Recompute hashes, fix the file's own <meta> CSP --------------------
const scripts = [...html.matchAll(/<script(?![^>]*src)[^>]*>(.*?)<\/script>/gs)].map((m) => m[1]);
const styles = [...html.matchAll(/<style[^>]*>(.*?)<\/style>/gs)].map((m) => m[1]);
if (scripts.length !== 16 || styles.length !== 2) {
  throw new Error(`expected 16 scripts + 2 styles, found ${scripts.length} + ${styles.length}`);
}
const scriptHash = sha256(scripts[0]);
const styleHashes = styles.map((s) => sha256(s));
// The <meta> CSP lists the old theme-script hash; swap in the new one.
html = once(html, "'sha256-VQAazbg2lXWKoW8xPt8O8zSVocQeZX/Szpp8Lmtp+ag='", `'sha256-${scriptHash}'`, 'meta CSP theme-script hash');

writeFileSync(file, html);
console.log(`patched ${file}`);
console.log(`new theme-script hash: sha256-${scriptHash}`);
styleHashes.forEach((h, i) => console.log(`new stylesheet[${i}] hash: sha256-${h}`));
console.log('Copy the changed hashes into _headers (the /* rule AND the /belay/floorplan/* rule).');
