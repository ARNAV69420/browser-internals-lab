// Automated CI Verification Suite for The Browser Internals Handbook
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

globalThis.localStorage = globalThis.localStorage || {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};
globalThis.window = globalThis.window || { devicePixelRatio: 1 };

let failures = 0;
function check(ok, msg) {
  if (!ok) {
    console.error('FAIL:', msg);
    failures++;
  }
}

const { CHAPTER_METAS } = await import(pathToFileURL(path.resolve('src/data/chapterMeta.js')).href);
const { LIVE_SOURCE_INDEX } = await import(pathToFileURL(path.resolve('src/data/liveSourceIndex.js')).href);
const { SEARCH_INDEX } = await import(pathToFileURL(path.resolve('src/data/searchIndex.js')).href);
const { GLOSSARY } = await import(pathToFileURL(path.resolve('src/data/glossary.js')).href);

check(CHAPTER_METAS.length === 23, `Expected 23 pages (home + 22 chapters), got ${CHAPTER_METAS.length}`);
const validIds = new Set(CHAPTER_METAS.map((m) => m.id));

// 1. Sequential numbering + HTML balance across all 22 pages
for (let i = 0; i < CHAPTER_METAS.length; i++) {
  const m = CHAPTER_METAS[i];
  const expectedNum = String(i).padStart(2, '0');
  check(m.num === expectedNum, `${m.id}: expected num=${expectedNum}, got ${m.num}`);
  check(Boolean(LIVE_SOURCE_INDEX[m.id]), `${m.id}: missing liveSourceIndex entry`);
  check(SEARCH_INDEX.some((d) => d.id === m.id), `${m.id}: missing searchIndex entry`);

  const srcPath = path.resolve(LIVE_SOURCE_INDEX[m.id]?.file || '');
  check(fs.existsSync(srcPath), `${m.id}: source file missing at ${srcPath}`);
  const mod = await import(pathToFileURL(srcPath).href);
  const html = mod.render(CHAPTER_METAS);
  for (const tag of ['div', 'ul', 'ol', 'table', 'svg']) {
    const opens = (html.match(new RegExp(`<${tag}\\b`, 'g')) || []).length;
    const closes = (html.match(new RegExp(`</${tag}>`, 'g')) || []).length;
    check(opens === closes, `${m.id}: unbalanced <${tag}> (${opens} open vs ${closes} close)`);
  }
}

// 2. Glossary links must point to real chapters and match chapter nums
const metaById = new Map(CHAPTER_METAS.map((m) => [m.id, m]));
for (const g of GLOSSARY) {
  check(validIds.has(g.ch), `Glossary "${g.term}" references unknown chapter "${g.ch}"`);
  const target = metaById.get(g.ch);
  check(target && target.num === g.num, `Glossary "${g.term}" num=${g.num} mismatches ${g.ch} num=${target?.num}`);
}

// 3. Enforce code-splitting budget on dist/ entry JS chunk
const distAssets = path.resolve('dist/assets');
if (fs.existsSync(distAssets)) {
  const files = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'));
  const entry = files.find((f) => f.startsWith('index-'));
  check(Boolean(entry), 'dist/assets/index-*.js entry chunk missing');
  if (entry) {
    const sizeKB = fs.statSync(path.join(distAssets, entry)).size / 1024;
    console.log(`Entry chunk: ${entry} = ${sizeKB.toFixed(1)} KB (${files.length} total JS chunks)`);
    check(sizeKB < 140, `Entry JS chunk too large (${sizeKB.toFixed(1)} KB >= 140 KB) — check code splitting!`);
  }
  const wasmPath = path.resolve('dist/wasm/renderer.wasm');
  check(fs.existsSync(wasmPath), 'dist/wasm/renderer.wasm missing');
  if (fs.existsSync(wasmPath)) {
    const buf = fs.readFileSync(wasmPath);
    check(WebAssembly.validate(buf), 'dist/wasm/renderer.wasm failed WebAssembly.validate()');
  }
} else {
  check(false, 'dist/assets missing — run npm run build first');
}

if (failures > 0) {
  console.error(`\nVerification FAILED with ${failures} issue(s).`);
  process.exit(1);
}
console.log(
  `✓ Verified all ${CHAPTER_METAS.length} pages, ${GLOSSARY.length} glossary terms, live-source chunks, search index, WASM binary & bundle budget.`
);
