'use strict';

const { REQUESTS, parseTasuDtcResponse } = require('./tasu-adapter');
const { createDiagnosticSession } = require('./session');

const ORDER = ['stored', 'pending', 'permanent'];

/**
 * A read-only scan coordinator. The caller supplies a transport that sends
 * exactly one SAE J1979 service and resolves with a TASU response event.
 * It never sends a clear-fault request or invents missing ECU results.
 */
function createFaultScan({ target = 0x12, request, timeoutMs = 5000, clock = Date.now, onProgress = () => {} }) {
  if (!Number.isInteger(target) || target < 0 || target > 255) throw new RangeError('Invalid ECU target');
  if (typeof request !== 'function') throw new TypeError('A read-only request function is required');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) throw new RangeError('Invalid scan timeout');
  if (typeof clock !== 'function') throw new TypeError('Invalid clock');
  if (typeof onProgress !== 'function') throw new TypeError('Invalid progress callback');
  const session = createDiagnosticSession();
  let running = false;
  let progress = { status: 'idle', completed: [], current: null };
  const getProgress = () => ({ ...progress, completed: progress.completed.slice() });
  const updateProgress = (next) => {
    progress = { ...next, completed: next.completed.slice() };
    try { onProgress(getProgress()); } catch (_) { /* UI callback must not interrupt a scan */ }
  };

  async function run() {
    if (running) throw new Error('Diagnostic scan already running');
    running = true;
    session.start();
    updateProgress({ status: 'loading', completed: [], current: ORDER[0] });
    const responses = [];
    try {
      for (const category of ORDER) {
        updateProgress({ status: 'loading', completed: progress.completed, current: category });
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
          updateProgress({ status: 'loading', completed: progress.completed.concat(category), current: null });
        } finally {
          clearTimeout(timer);
        }
      }
      const result = session.receive(responses, clock());
      updateProgress({ status: result.status, completed: progress.completed, current: null });
      return result;
    } catch (error) {
      // A partial scan is an error, never a clean report.
      const result = session.fail(error);
      updateProgress({ status: 'error', completed: progress.completed, current: null });
      return result;
    } finally {
      running = false;
    }
  }


  function reset() {
    if (running) throw new Error('Cannot reset while diagnostic scan is running');
    updateProgress({ status: 'idle', completed: [], current: null });
    return session.reset();
  }
  return { run, getState: session.getState, getProgress, reset };
}

module.exports = { createFaultScan };
