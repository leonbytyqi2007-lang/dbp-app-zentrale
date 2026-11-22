'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createFaultScan } = require('./scan');
const frame = (service, payload) => ({ errorCode: 'NO_ERROR', udsResponse: Uint8Array.from([0, 0, 0, 0, 0, 0, 0x12, 0, 0, service + 0x40, ...payload]) });

test('runs only three read-only services in order and merges final codes', async () => {
  const sent = [];
  const scan = createFaultScan({ request: async ({ target, service }) => {
    sent.push([target, service]);
    return frame(service, service === 0x03 ? [0x03, 0] : [0, 0]);
  }, clock: () => 123 });
  const state = await scan.run();
  assert.equal(state.status, 'ready');
  assert.equal(state.updatedAt, 123);
  assert.deepEqual(sent, [[0x12, 0x03], [0x12, 0x07], [0x12, 0x0A]]);
  assert.equal(state.categories.stored[0].code, 'P0300');
  assert.equal(state.categories.pending.length, 0);
});

test('fails closed on missing ECU answer and preserves the error in state', async () => {
  let calls = 0;
  const scan = createFaultScan({ request: async ({ service }) => {
    calls++;
    return service === 0x07 ? null : frame(service, [0, 0]);
  } });
  const result = await scan.run();
  assert.equal(result.status, 'error');
  assert.match(result.error, /transport error|Missing TASU|Cannot read/);
  assert.equal(scan.getState().status, 'error');
  assert.equal(calls, 2);
});

test('rejects concurrent scans and times out an unresponsive transport', async () => {
  let resolve;
  const scan = createFaultScan({ request: () => new Promise(r => { resolve = r; }), timeoutMs: 20 });
  const first = scan.run();
  await assert.rejects(() => scan.run(), /already running/);
  const result = await first;
  assert.equal(result.status, 'error');
  assert.match(result.error, /timed out/);
  resolve(frame(0x03, [0, 0]));
});

test('reports accurate progress without allowing UI callbacks to break the scan', async () => {
  const events = [];
  const scan = createFaultScan({
    request: async ({ service }) => frame(service, [0, 0]),
    onProgress: progress => { events.push(progress); if (progress.current === 'pending') throw new Error('UI failure'); }
  });
  assert.deepEqual(scan.getProgress(), { status: 'idle', completed: [], current: null });
  const result = await scan.run();
  assert.equal(result.status, 'ready');
  assert.deepEqual(scan.getProgress(), { status: 'ready', completed: ['stored', 'pending', 'permanent'], current: null });
  assert(events.some(progress => progress.current === 'pending'));
  const snapshot = scan.getProgress();
  snapshot.completed.push('fake');
  assert.equal(scan.getProgress().completed.length, 3);
  scan.reset();
  assert.equal(scan.getProgress().status, 'idle');
});

test('cannot reset an active scan or falsely mark an incomplete scan complete', async () => {
  let release;
  const scan = createFaultScan({
    request: () => new Promise(resolve => { release = resolve; }),
    timeoutMs: 1000
  });
  const pending = scan.run();
  assert.throws(() => scan.reset(), /Cannot reset/);
  await new Promise(resolve => setImmediate(resolve));
  release(null);
  const result = await pending;
  assert.equal(result.status, 'error');
  assert.equal(scan.getProgress().status, 'error');
  assert.deepEqual(scan.getProgress().completed, []);
});
