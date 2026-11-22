'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createDiagnosticSession } = require('../session');
const { createController } = require('../src/controller');
const { sessionToUnits, applySessionToController } = require('../src/session-screen-bridge');

test('completed three-service scan populates existing renderer controller', () => {
  const session = createDiagnosticSession();
  const state = session.receive([
    [0x43, 0x03, 0x00],
    [0x47, 0xC1, 0x00],
    [0x4A, 0x03, 0x00]
  ], 123);
  const units = sessionToUnits(state);
  assert.equal(units.length, 1);
  assert.equal(units[0].address, 'OBD');
  assert.deepEqual(units[0].faults.map(f => f.status), ['Stored', 'Pending', 'Permanent']);
  const updated = {};
  const controller = createController({ set(name, value) { updated[name] = value; } });
  applySessionToController(controller, state);
  assert.equal(controller.state().ecuCount, 1);
  assert.match(updated.dtcPlaceholder.text, /P0300/);
  assert.match(updated.dtcPlaceholder.text, /U0100/);
  assert.match(updated.overviewHint.text, /not a full BMW ECU scan/);
});

test('failed and incomplete scans never overwrite the last valid screen', () => {
  const session = createDiagnosticSession();
  const controller = createController({ set() {} });
  const ready = session.receive([[0x43, 0x03, 0x00], [0x47, 0, 0], [0x4A, 0, 0]], 10);
  applySessionToController(controller, ready);
  const failed = session.receive([[0x43, 0, 0]], 20);
  assert.equal(failed.status, 'error');
  assert.throws(() => applySessionToController(controller, failed), /completed/);
  assert.equal(controller.state().ecuCount, 1);
});

test('empty OBD scan states all three categories without implying a full vehicle scan', () => {
  const session = createDiagnosticSession();
  const state = session.receive([[0x43, 0, 0], [0x47, 0, 0], [0x4A, 0, 0]], 22);
  const updated = {};
  const controller = createController({ set(name, value) { updated[name] = value; } });
  applySessionToController(controller, state);
  assert.match(updated.dtcPlaceholder.text, /No stored, pending or permanent OBD-II codes reported/);
  assert.match(updated.overviewHint.text, /emissions diagnostics only/);
  assert.equal(updated.faultCountValue.text, '0');
});
