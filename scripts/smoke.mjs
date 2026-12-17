import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const required = ['out/index.html', 'out/404.html', 'out/sitemap.xml', 'out/robots.txt', 'out/version.json'];
const missing = required.filter((p) => !existsSync(fileURLToPath(new URL('../' + p, import.meta.url))));
if (missing.length) { console.error('smoke: faltando', missing); process.exit(1); }
const html = readFileSync(fileURLToPath(new URL('../out/index.html', import.meta.url)), 'utf8');
if (!html.includes('Hello, world')) { console.error('smoke: index.html sem conteúdo esperado'); process.exit(1); }

// Verify vendor tarball SHA-256
const vendorDir = fileURLToPath(new URL('../vendor/', import.meta.url));
const tarball = 'botanarede-sdk-0.1.3-147f15b.tgz';
const sha256File = tarball + '.sha256';
const tarballPath = resolve(vendorDir, tarball);
const sha256Path = resolve(vendorDir, sha256File);

if (!existsSync(tarballPath)) { console.error('smoke: tarball não encontrado:', tarball); process.exit(1); }
if (!existsSync(sha256Path)) { console.error('smoke: .sha256 não encontrado:', sha256File); process.exit(1); }

const expected = readFileSync(sha256Path, 'utf8').trim().split(/\s+/)[0];
const actual = createHash('sha256').update(readFileSync(tarballPath)).digest('hex');
if (expected !== actual) {
  console.error('smoke: hash do tarball não confere');
  console.error('  esperado:', expected);
  console.error('  atual:  ', actual);
  process.exit(1);
}

console.log('smoke: ok', required.join(', '), '| tarball hash:', actual.slice(0, 16) + '...');
