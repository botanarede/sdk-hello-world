// Consumer-side proof of the vendored SDK deploy contract for GitHub Pages.
//
// Reads the built static output, builds the minimal release manifest that
// describes this site, validates it against the SDK's ReleaseManifestSchema
// and asks the vendored githubPagesAdapter for its deploy plan. The plan for
// GitHub Pages returns metadata only (no generated files), so nothing is
// written into the output directory beyond what the build already produced.
//
// Deterministic: no timestamps, no randomness, no network, no environment
// reads. The only input is an optional output directory argument (default
// "out", matching the build output). Identical inputs produce identical
// output and the same exit code.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ReleaseManifestSchema } from '@botanarede/sdk/contracts';
import { generateGitHubPagesArtifact, githubPagesAdapter } from '@botanarede/sdk/deploy';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const outDirArg = process.argv[2];
const outLabel = outDirArg ?? 'out';
const outDir = outDirArg
  ? resolve(repoRoot, outDirArg)
  : fileURLToPath(new URL('../out', import.meta.url));

// Path guard: refuse if the resolved output directory escapes the repo's out/
const expectedOutDir = resolve(repoRoot, 'out');
if (!outDir.startsWith(expectedOutDir + sep) && outDir !== expectedOutDir) {
  fail(`error: output directory "${outDirArg}" resolves outside the expected output directory (${expectedOutDir}). Aborting for safety.`);
}

function fail(message) {
  console.error(`deploy-plan: ${message}`);
  process.exit(1);
}

const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function mimeFor(filePath) {
  const dot = filePath.lastIndexOf('.');
  if (dot === -1) return 'application/octet-stream';
  return MIME_BY_EXT[filePath.slice(dot)] ?? 'application/octet-stream';
}

// Cache classes per the SDK release contract, derived from the file path.
function cacheClassFor(filePath) {
  if (filePath.startsWith('/_cms/static/')) return 'immutable';
  if (filePath.startsWith('/_cms/data/')) return 'data';
  if (filePath === '/cms-release.json' || filePath === '/version.json') return 'no-cache';
  return 'page';
}

function listFiles(dir, prefix = '') {
  const found = [];
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    const rel = prefix + entry;
    if (statSync(full).isDirectory()) {
      found.push(...listFiles(full, rel + '/'));
    } else {
      found.push(rel);
    }
  }
  return found;
}

if (!existsSync(outDir)) fail(`output directory not found: ${outLabel}`);
const relativeFiles = listFiles(outDir);
if (relativeFiles.length === 0) fail(`output directory is empty: ${outLabel}`);

// Minimal release manifest for this site, per the SDK ReleaseManifestSchema
// (schema 4). Synthetic values only: the origin and tenant come from
// site.json, file entries describe the built output, and everything the
// GitHub Pages target cannot serve (headers, redirects, proxy) is not
// required by this static-site manifest.
const site = JSON.parse(readFileSync(new URL('../site.json', import.meta.url), 'utf8'));
const consumerPackage = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const sdkPackage = JSON.parse(
  readFileSync(new URL('../node_modules/@botanarede/sdk/package.json', import.meta.url), 'utf8'),
);

const files = {};
for (const rel of relativeFiles) {
  const content = readFileSync(join(outDir, rel));
  files['/' + rel] = {
    sha256: createHash('sha256').update(content).digest('hex'),
    bytes: content.length,
    type: mimeFor(rel),
    cache: cacheClassFor('/' + rel),
  };
}

const manifest = {
  schema: 4,
  release: {
    id: createHash('sha256').update(JSON.stringify(files)).digest('hex'),
    tenantId: site.tenant.tenantId,
    revision: 1,
    configRevision: createHash('sha256')
      .update(readFileSync(new URL('../site.json', import.meta.url)))
      .digest('hex'),
    engineVersion: sdkPackage.version,
    kind: 'full',
    builtAt: '1970-01-01T00:00:00.000Z',
    dataRevision: 0,
  },
  site: {
    origin: site.site.baseUrl,
  },
  files,
  routes: existsSync(join(outDir, 'index.html')) ? { '/': '/index.html' } : {},
  notFound: existsSync(join(outDir, '404.html')) ? '/404.html' : '/index.html',
  urlStyle: { cleanUrls: true, trailingSlash: false },
  redirects: [],
  headerSets: {},
  headerRules: [],
  proxies: [],
  requires: ['cleanUrls', 'notFound'],
  inlineScriptHashes: [],
};

const parsed = ReleaseManifestSchema.safeParse(manifest);
if (!parsed.success) {
  fail('manifest does not satisfy ReleaseManifestSchema: ' + parsed.error.message);
}

const hostTarget = {
  target: 'github-pages',
  projectName: consumerPackage.name,
};
const plan = githubPagesAdapter.plan(parsed.data, hostTarget);

if (plan.target !== 'github-pages') {
  fail(`plan target is ${plan.target}, expected github-pages`);
}
if (plan.gaps.length > 0) {
  for (const gap of plan.gaps) {
    console.error(`deploy-plan: blocking gap [${gap.requirement}]: ${gap.effect}`);
  }
  fail(`plan reports ${plan.gaps.length} blocking gap(s) for this site`);
}

// Per the contract, generated config files would be materialized into the
// output directory. The GitHub Pages plan carries none; keep the branch for
// contract compliance and report what was written (zero for this target).
let written = 0;
for (const file of plan.files) {
  const target = join(outDir, file.path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, file.content);
  written += 1;
}

const artifact = generateGitHubPagesArtifact(parsed.data, outLabel);
if (artifact.environment !== 'github-pages') {
  fail(`artifact environment is ${artifact.environment}, expected github-pages`);
}
const capabilityList = Object.entries(plan.capabilities)
  .map(([name, supported]) => `${name}=${supported}`)
  .join(' ');

console.log(`deploy-plan: target=${plan.target}`);
console.log(`deploy-plan: project=${hostTarget.projectName}`);
console.log(
  `deploy-plan: manifest files=${Object.keys(files).length} routes=${Object.keys(manifest.routes).length} notFound=${manifest.notFound}`,
);
console.log(`deploy-plan: capabilities ${capabilityList}`);
console.log(`deploy-plan: gaps=0`);
console.log(
  `deploy-plan: artifact outputDir=${artifact.outputDir} environment=${artifact.environment} permissions pages=${artifact.permissions.pages},id-token=${artifact.permissions.idToken}`,
);
console.log(`deploy-plan: plan files materialized=${written}`);
console.log('deploy-plan: ok');
