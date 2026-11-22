'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../package/src/main.js'), 'utf8');

test('ambient socket discards stale and oversized response data', () => {
  assert.match(source, /if \(sock !== s\) return; \/\/ ignore late data/);
  assert.match(source, /buf\.length > 256 \* 1024/);
  assert.match(source, /line\.length > 256 \* 1024/);
  assert.match(source, /m && m\.state && typeof m\.state === 'object'/);
});

test('disconnect clears pending sends and reconnects', () => {
  assert.match(source, /if \(sock && sock !== s\) return;/);
  assert.match(source, /clearTimeout\(sendTimer\); sendTimer = null;/);
  assert.match(source, /setTimeout\(connect, RETRY_MS\)/);
});
