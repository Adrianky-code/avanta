// node render.cjs <svg> <size> <out.png> [opaque]  — exact pixel size, transparent unless opaque
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const jobs = JSON.parse(process.argv[2]);
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 });
  for (const [src, w, out, h] of jobs) {
    const svg = fs.readFileSync(src, 'utf8').replace('<svg ', `<svg width="${w}" height="${h || w}" style="display:block" `);
    await p.setViewportSize({ width: w, height: h || w });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await p.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h || w } });
  }
  await b.close();
})();
