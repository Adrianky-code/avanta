#!/usr/bin/env node
// Builds the GitHub Pages site: the web app under /avanta/ plus privacy.html made from PRIVACY.md.
//   node scripts/build-pages.mjs [outDir]
// Prices come from the price-feed branch (EXPO_PUBLIC_PRICE_FEED_URL), as in the phone app.
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'pages');
const baseUrl = process.env.AVANTA_BASE_URL ?? '/avanta';
rmSync(out, { recursive: true, force: true });
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', out], {
  stdio: 'inherit',
  env: {
    ...process.env,
    AVANTA_SINGLE_FILE: '1',
    AVANTA_BASE_URL: baseUrl,
    EXPO_PUBLIC_PRICE_FEED_URL:
      process.env.EXPO_PUBLIC_PRICE_FEED_URL ?? 'https://raw.githubusercontent.com/Adrianky-code/avanta/price-feed',
  },
});
// GitHub Pages hides folders that start with "_" (like _expo) unless Jekyll is off.
writeFileSync(join(out, '.nojekyll'), '');
// Any deep link (a reload on /avanta/meals) gets the app, which then routes itself.
copyFileSync(join(out, 'index.html'), join(out, '404.html'));
writeFileSync(join(out, 'privacy.html'), page(markdown(readFileSync('PRIVACY.md', 'utf8'))));
console.log(`GitHub Pages site written to ${out}`);

function inline(s) {
  return s
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
}

function slug(s) {
  return s.toLowerCase().trim().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-');
}

// Enough Markdown for PRIVACY.md: headings, paragraphs, lists, tables, rules, bold and links.
function markdown(md) {
  const html = [];
  const lines = md.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = line.match(/^(#{1,4}) (.*)$/);
    if (h) {
      html.push(`<h${h[1].length} id="${slug(h[2])}">${inline(h[2])}</h${h[1].length}>`);
    } else if (line.trim() === '---') {
      html.push('<hr>');
    } else if (line.startsWith('- ')) {
      const items = [];
      while (i < lines.length && lines[i].startsWith('- ')) items.push(`<li>${inline(lines[i++].slice(2))}</li>`);
      i--;
      html.push(`<ul>${items.join('')}</ul>`);
    } else if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      i--;
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()));
      const [head, , ...body] = rows;
      html.push(
        `<table><thead><tr>${cells(head).map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>` +
          body.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') +
          '</tbody></table>',
      );
    } else if (line.trim()) {
      const para = [];
      while (i < lines.length && lines[i].trim() && !/^(#|- |\||---)/.test(lines[i])) para.push(lines[i++]);
      i--;
      html.push(`<p>${inline(para.join(' '))}</p>`);
    }
  }
  return html.join('\n');
}

function page(body) {
  return `<!DOCTYPE html>
<html lang="bg"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Avanta: политика за поверителност / Privacy Policy</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:46rem;margin:0 auto;padding:1.5rem;color:#1d2a24;background:#faf7ee}
h1{color:#0f3d2e;line-height:1.25}h2,h3{color:#0f3d2e}a{color:#2f7a4d}table{border-collapse:collapse;width:100%;margin:1rem 0}
th,td{border:1px solid #d9d4c4;padding:.4rem .6rem;text-align:left;vertical-align:top}th{background:#efeadb}hr{border:0;border-top:1px solid #d9d4c4}</style>
</head><body>
${body}
</body></html>
`;
}
