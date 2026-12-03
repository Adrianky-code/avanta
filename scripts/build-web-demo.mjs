#!/usr/bin/env node
// Builds a web demo that runs from any folder or static host (no server routing needed):
//   node scripts/build-web-demo.mjs [outDir]
// Every route goes into one script (see app.config.js), file paths become relative, and the
// URL path is reset to "/" before the app starts so Expo Router opens on Home.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'web-demo');
rmSync(out, { recursive: true, force: true });
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', out], {
  stdio: 'inherit',
  env: { ...process.env, AVANTA_SINGLE_FILE: '1' },
});

const file = join(out, 'index.html');
let html = readFileSync(file, 'utf8');
html = html.replace(/(href|src)="\/(?!\/)/g, '$1="./');
// Runs after the deferred script tags above it have resolved their relative URLs, and before
// they execute.
const boot = `<script>try{if(location.pathname!=='/')history.replaceState(null,'','/'+location.hash)}catch(e){}</script>`;
html = html.replace('</body>', `${boot}\n</body>`);
html = html.replace('<title>Avanta</title>', '<title>Avanta</title>\n    <meta name="theme-color" content="#1F4D3A" />');
writeFileSync(file, html);
console.log(`Web demo written to ${out}`);
