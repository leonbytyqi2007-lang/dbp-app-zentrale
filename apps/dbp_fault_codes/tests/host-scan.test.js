'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHostScan } = require('../src/host-scan');

const frame = (service) => ({
  errorCode: 'NO_ERROR',
  udsResponse: Uint8Array.from([0, 0, 0, 0, 0, 0, 0x12, 0, 0, service + 0x40, 0, 0])
});

test('explicit scan delivers only a completed three-service result to host', async () => {
  const received = [], services = [], progress = [];
  const host = { acceptDiagnosticSession: s => received.push(s), disconnect() {} };
  const adapter = createHostScan({
    host, request: async ({ service }) => { services.push(service); return frame(service); },
    onProgress: p => progress.push(p.status)
  });
  assert.equal(received.length, 0, 'No scan on construction');
  const result = await adapter.run();
  assert.equal(result.status, 'ready');
  assert.deepEqual(services, [0x03, 0x07, 0x0A]);
  assert.equal(received.length, 1);
  assert.equal(received[0].status, 'ready');
  assert(progress.includes('loading') && progress.includes('ready'));
});

test('failed scan does not publish partial results to host', async () => {
  let count = 0;
  const host = { acceptDiagnosticSession() { count++; }, disconnect() {} };
  const adapter = createHostScan({
    host, request: async ({ service }) => service === 0x07 ? null : frame(service)
  });
  assert.equal((await adapter.run()).status, 'error');
  assert.equal(count, 0);
});

test('disconnect invalidates in-flight results and blocks new scans', async () => {
  let release;
  let published = 0, disconnected = 0;
  const host = { acceptDiagnosticSession() { published++; }, disconnect() { disconnected++; } };
  const adapter = createHostScan({
    host, timeoutMs: 1000,
    request: ({ service }) => service === 0x03 ? new Promise(resolve => { release = resolve; }) : Promise.resolve(frame(service))
  });
  const pending = adapter.run();
  await new Promise(resolve => setImmediate(resolve));
  adapter.disconnect();
  assert.equal(disconnected, 1);
  assert.throws(() => adapter.reconnect(), /active scan/);
  release(frame(0x03));
  assert.equal((await pending).status, 'ready');
  assert.equal(published, 0);
  await assert.rejects(adapter.run(), /disconnected/);
  adapter.reconnect();
  assert.equal(adapter.getState().status, 'idle');
});

test('progress listener failures cannot stop the diagnostic scan', async () => {
  let delivered = 0;
  const adapter = createHostScan({
    host: { acceptDiagnosticSession() { delivered++; }, disconnect() {} },
    request: async ({ service }) => frame(service),
    onProgress() { throw new Error('Renderer unavailable'); }
  });
  assert.equal((await adapter.run()).status, 'ready');
  assert.equal(delivered, 1);
});

test('reconnect cannot reset scan while its completed result is still being delivered', async () => {
  let adapter;
  const host = {
    acceptDiagnosticSession() {
      assert.throws(() => adapter.reconnect(), /active scan/);
    },
    disconnect() {}
  };
  adapter = createHostScan({ host, request: async ({ service }) => frame(service) });
  assert.equal((await adapter.run()).status, 'ready');
  adapter.disconnect();
  adapter.reconnect();
  assert.equal(adapter.getState().status, 'idle');
});
