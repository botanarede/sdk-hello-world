import { writeFileSync, readFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
writeFileSync(new URL('../out/version.json', import.meta.url), JSON.stringify({
  app: pkg.name,
  sdk: pkg.dependencies['@botanarede/sdk'],
  commit: process.env.GITHUB_SHA ?? process.env.DEPLOY_SHA ?? 'local',
  builtAt: new Date().toISOString(),
}, null, 2) + '\n');
