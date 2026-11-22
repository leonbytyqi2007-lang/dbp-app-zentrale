'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const http = require('node:http');
const { checkStatus, readStatus } = require('../src/bridge-status');

test('normalizes healthy bridge status without claiming MHD support', () => {
  const status = checkStatus({
    version: '1.0.0', state: 'running', enabled: true,
    address: '192.168.1.1', clientConnected: true
  });
  assert.equal(status.installed, true);
  assert.equal(status.hotspotReady, true);
  assert.equal(status.clientConnected, true);
  assert.equal(status.mhdCompatible, false);
  assert.equal(status.canFlash, false);
});

test('rejects malformed and misleading status payloads', () => {
  for (const invalid of [null, [], {}, { version: 'x', state: 'running', enabled: true },
    { version: '1.0.0', state: '', enabled: true }]) {
    assert.throws(() => checkStatus(invalid));
  }
  const disabled = checkStatus({
    version: '1.0.0', state: 'stopped', enabled: false,
    address: '192.168.1.1', clientConnected: true
  });
  assert.equal(disabled.hotspotReady, false);
  assert.equal(disabled.clientConnected, false);
});

test('reads only GET /status through a local Unix socket', async () => {
  let observed;
  const mockHttp = {
    request(options, callback) {
      observed = options;
      const req = new (require('node:events').EventEmitter)();
      req.setTimeout = () => req;
      req.end = () => {
        const res = new (require('node:stream').PassThrough)();
        res.statusCode = 200;
        res.setEncoding = require('node:stream').PassThrough.prototype.setEncoding.bind(res);
        callback(res);
        res.end(JSON.stringify({ version: '1.0.0', state: 'running', enabled: true }));
      };
      req.destroy = () => {};
      return req;
    }
  };
  const result = await readStatus({ http: mockHttp, socketPath: '/tmp/dbp-test.sock' });
  assert.equal(observed.method, 'GET');
  assert.equal(observed.path, '/status');
  assert.equal(observed.socketPath, '/tmp/dbp-test.sock');
  assert.equal(result.mhdCompatible, false);
});
