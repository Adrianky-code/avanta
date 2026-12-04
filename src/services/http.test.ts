/// <reference types="node" />
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';

import { fetchWithTimeout } from './http';

test('a server that never answers is given up on after the time limit', async () => {
  const server = createServer(() => {}).listen(0);
  const { port } = server.address() as AddressInfo;
  const t0 = Date.now();
  await assert.rejects(fetchWithTimeout(`http://127.0.0.1:${port}/`, {}, 200));
  assert.ok(Date.now() - t0 < 2000);
  server.closeAllConnections();
  server.close();
});
