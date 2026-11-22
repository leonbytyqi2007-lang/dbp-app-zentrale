'use strict';

/**
 * Explicit user-initiated, read-only diagnostic scan to RHMI bridge.
 * The host provides the already attached RHMI adapter and a verified transport.
 * Nothing runs automatically on boot and no ECU clear/write is exposed.
 */
const { createFaultScan } = require('../scan');

function createHostScan({ host, request, target = 0x12, timeoutMs = 5000, clock = Date.now, onProgress = () => {} }) {
  if (!host || typeof host.acceptDiagnosticSession !== 'function' || typeof host.disconnect !== 'function') {
    throw new TypeError('Attached Fault Codes RHMI host required');
  }
  if (typeof onProgress !== 'function') throw new TypeError('Invalid progress listener');
  let generation = 0;
  let connected = true;
  let active = false;
  const scan = createFaultScan({
    request, target, timeoutMs, clock,
    onProgress: event => {
      if (connected) {
        try { onProgress(event); } catch (_) { /* A UI listener cannot abort diagnostics. */ }
      }
    }
  });
  async function run() {
    if (!connected) throw new Error('Diagnostic host disconnected');
    if (active) throw new Error('Diagnostic scan already running');
    active = true;
    const current = generation;
    try {
      const result = await scan.run();
      if (connected && generation === current && result.status === 'ready') {
        host.acceptDiagnosticSession(result);
      }
      return result;
    } finally {
      active = false;
    }
  }
  function disconnect() {
    connected = false;
    generation++;
    host.disconnect();
  }
  function reconnect() {
    if (active) {
      throw new Error('Cannot reconnect during an active scan');
    }
    connected = true;
    scan.reset();
  }
  return Object.freeze({ run, disconnect, reconnect, getProgress: scan.getProgress, getState: scan.getState });
}

module.exports = { createHostScan };
