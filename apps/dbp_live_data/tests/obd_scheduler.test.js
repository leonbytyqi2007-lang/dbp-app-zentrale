'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../package/src/main.js'), 'utf8');

test('scheduler returns null when DME supports no fast PIDs', () => {
  const start = source.indexOf('function nextRequest() {');
  const end = source.indexOf('\nfunction connectTasu()', start);
  assert(start >= 0 && end > start);
  const code = source.slice(start, end);
  const make = new Function('queue', 'SLOW_PIDS', 'usablePid', 'DME', 'EGS', 'supported', 'multi', 'fastPids', 'obdCount', 'slowNextStart',
    'let slowNext = slowNextStart; let fastTurn = true; ' + code + '\nreturn nextRequest;');
  const next = make([], [], () => false, 0x12, 0x18, {}, false, () => [], 0, 0);
  assert.equal(next(), null);
  assert.equal(next(), null);
});

test('OBD sender explicitly rejects empty scheduled requests', () => {
  assert.match(source, /if \(!req \|\| !req\.pids\.length\) return;/);
  assert.match(source, /if \(!fast\.length\) return null;/);
});
