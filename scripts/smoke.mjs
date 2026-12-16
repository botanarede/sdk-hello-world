import { existsSync, readFileSync } from 'node:fs';
const required = ['out/index.html', 'out/404.html', 'out/sitemap.xml', 'out/robots.txt', 'out/version.json'];
const missing = required.filter((p) => !existsSync(new URL('../' + p, import.meta.url)));
if (missing.length) { console.error('smoke: faltando', missing); process.exit(1); }
const html = readFileSync(new URL('../out/index.html', import.meta.url), 'utf8');
if (!html.includes('Hello, world')) { console.error('smoke: index.html sem conteúdo esperado'); process.exit(1); }
console.log('smoke: ok', required.join(', '));
