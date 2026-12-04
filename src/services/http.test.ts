/// <reference types="node" />
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';

import { fetchJson } from './http';

async function withServer(handler: Parameters<typeof createServer>[1], run: (url: string) => Promise<void>) {
  const server = createServer(handler).listen(0);
  try {
    await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('a server that never answers is given up on after the time limit', () =>
  withServer(() => {}, async (url) => {
    const t0 = Date.now();
    await assert.rejects(fetchJson(url, {}, 200));
    assert.ok(Date.now() - t0 < 2000);
  }));

test('a transfer that stalls after the headers is given up on too', () =>
  withServer((_req, res) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.write('{"stores": ['); }, async (url) => {
    const t0 = Date.now();
    await assert.rejects(fetchJson(url, {}, 300));
    assert.ok(Date.now() - t0 < 2000);
  }));

test('a normal answer is parsed; an error status is an error', async () => {
  await withServer((_req, res) => res.end('{"ok":1}'), async (url) => assert.deepEqual(await fetchJson(url), { ok: 1 }));
  await withServer((_req, res) => { res.statusCode = 404; res.end(); }, async (url) => { await assert.rejects(fetchJson(url), /HTTP 404/); });
});
