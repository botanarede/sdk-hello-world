import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const required = ['out/index.html', 'out/404.html', 'out/sitemap.xml', 'out/robots.txt', 'out/version.json'];
const missing = required.filter((p) => !existsSync(fileURLToPath(new URL('../' + p, import.meta.url))));
if (missing.length) { console.error('smoke: missing', missing); process.exit(1); }
const html = readFileSync(fileURLToPath(new URL('../out/index.html', import.meta.url)), 'utf8');
if (!html.includes('Hello, world')) { console.error('smoke: index.html without expected content'); process.exit(1); }

// Verify the installed SDK is the exact version pinned in package.json
const pinned = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).dependencies['@botanarede/sdk'];
const installed = JSON.parse(readFileSync(new URL('../node_modules/@botanarede/sdk/package.json', import.meta.url), 'utf8')).version;
if (installed !== pinned) {
  console.error('smoke: installed SDK version mismatch');
  console.error('  pinned:   ', pinned);
  console.error('  installed:', installed);
  process.exit(1);
}

console.log('smoke: ok', required.join(', '), '| sdk:', installed);
