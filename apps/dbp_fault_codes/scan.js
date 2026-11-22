'use strict';

const { REQUESTS, parseTasuDtcResponse } = require('./tasu-adapter');
const { createDiagnosticSession } = require('./session');

const ORDER = ['stored', 'pending', 'permanent'];

/**
 * A read-only scan coordinator. The caller supplies a transport that sends
 * exactly one SAE J1979 service and resolves with a TASU response event.
 * It never sends a clear-fault request or invents missing ECU results.
 */
function createFaultScan({ target = 0x12, request, timeoutMs = 5000, clock = Date.now }) {
  if (!Number.isInteger(target) || target < 0 || target > 255) throw new RangeError('Invalid ECU target');
  if (typeof request !== 'function') throw new TypeError('A read-only request function is required');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) throw new RangeError('Invalid scan timeout');
  if (typeof clock !== 'function') throw new TypeError('Invalid clock');
  const session = createDiagnosticSession();
  let running = false;

  async function run() {
    if (running) throw new Error('Diagnostic scan already running');
    running = true;
    session.start();
    const responses = [];
    try {
      for (const category of ORDER) {
        const service = REQUESTS[category];
        let timer;
        try {
          const event = await Promise.race([
            Promise.resolve().then(() => request({ target, service })),
            new Promise((_, reject) => {
              timer = setTimeout(() => reject(new Error('Diagnostic request timed out: ' + category)), timeoutMs);
            })
          ]);
          const payload = parseTasuDtcResponse(event, target, service);
          if (!payload) throw new Error('No final diagnostic response: ' + category);
          responses.push(payload);
        } finally {
          clearTimeout(timer);
        }
      }
      return session.receive(responses, clock());
    } catch (error) {
      // A partial scan is an error, never a clean report.
      return session.receive(responses, clock()).status === 'error'
        ? sessionFailure(error)
        : session.getState();
    } finally {
      running = false;
    }
  }

  function sessionFailure(error) {
    // The session's existing error state already rejects partial scans.
    // Surface the actual transport failure instead of only 'missing category'.
    return { ...session.getState(), error: error.message };
  }

  return { run, getState: session.getState, reset: session.reset };
}

module.exports = { createFaultScan };
