'use strict';
/* No BMW, SDK or Unix service required: exercise the actual status parser and
 * read-only HTTP client against a fake local transport. */
const assert = require('assert');
const EventEmitter = require('events');
const bridge = require('../package/src/bridge-status.js');

function mockTransport(code, body, options) {
    options = options || {};
    let requestOptions;
    const http = { request(opts, onResponse) {
        requestOptions = opts;
        const req = new EventEmitter();
        req.setTimeout = (_, cb) => { req.onTimeout = cb; };
        req.destroy = () => {};
        req.end = () => {
            const res = new EventEmitter();
            res.statusCode = code;
            res.setEncoding = () => {};
            res.resume = () => {};
            onResponse(res);
            process.nextTick(() => {
                if (options.error) res.emit('error', Error('socket closed'));
                else { res.emit('data', body); res.emit('end'); }
            });
        };
        return req;
    }};
    return { request: http.request, get requestOptions() { return requestOptions; } };
}

async function main() {
    const good = JSON.stringify({ version: '1.0.0', state: 'running', enabled: true,
        address: '192.168.1.1', clientConnected: true });
    const transport = mockTransport(200, good);
    const status = await bridge.readStatus({ http: transport });
    assert.strictEqual(status.installed, true);
    assert.strictEqual(status.clientConnected, true);
    assert.strictEqual(status.mhdCompatible, false);
    assert.strictEqual(status.canFlash, false);
    assert.strictEqual(bridge.connectionStage(status), 'DIAGNOSTIC_CLIENT_UNKNOWN');
    assert.strictEqual(bridge.checkStatus({ version: '1.0.0', state: 'starting', enabled: true,
        address: '192.168.1.1', clientConnected: true }).hotspotReady, false);
    assert.strictEqual(bridge.checkStatus({ version: '1.0.0', state: 'starting', enabled: true,
        address: '192.168.1.1', clientConnected: true }).clientConnected, false);
    assert.strictEqual(bridge.checkStatus({ version: '1.0.0', state: 'running', enabled: true,
        address: '   ', clientConnected: false }).hotspotReady, false);
    assert.strictEqual(bridge.connectionStage(null), 'BRIDGE_NOT_DETECTED');
    assert.strictEqual(bridge.connectionStage({ installed:true, enabled:false }), 'BRIDGE_NOT_READY');
    assert.strictEqual(bridge.connectionStage({ installed:true, enabled:true, hotspotReady:false }), 'BRIDGE_NOT_READY');
    assert.strictEqual(bridge.connectionStage({ installed:true, enabled:true, hotspotReady:true, clientConnected:false }), 'AWAITING_DIAGNOSTIC_CLIENT');
    assert.deepStrictEqual({ method: transport.requestOptions.method,
        path: transport.requestOptions.path, socketPath: transport.requestOptions.socketPath },
        { method: 'GET', path: '/status', socketPath: bridge.DEFAULT_SOCKET });
    for (const response of [
        { version: '1.0.0', state: 'running', enabled: 'true' },
        { version: '1.0.0', state: 'running', enabled: true, clientConnected: true },
        { version: 'x', state: 'running', enabled: true },
        { version: '1.0.0', state: '', enabled: true }
    ]) {
        if (response.version === '1.0.0' && response.enabled === true && response.state === 'running') {
            assert.strictEqual(bridge.checkStatus(response).mhdCompatible, false);
        } else assert.throws(() => bridge.checkStatus(response));
    }
    assert.strictEqual(bridge.checkStatus({ version: '1.0.0', state: 'running', enabled: false,
        clientConnected: true }).clientConnected, false);
    // A fake client or a spoofed claim of MHD support must never unlock flashing.
    for (const state of ['running', 'listening_unverified']) {
        const observed = bridge.checkStatus({ version: '1.0.0', state, enabled: true,
            address: '192.0.2.2:6801', clientConnected: true,
            mhdCompatible: true, canFlash: true });
        assert.strictEqual(observed.hotspotReady, true);
        assert.strictEqual(observed.clientConnected, true);
        assert.strictEqual(observed.mhdCompatible, false);
        assert.strictEqual(observed.canFlash, false);
        assert.strictEqual(bridge.connectionStage(observed), 'DIAGNOSTIC_CLIENT_UNKNOWN');
    }
    for (const state of ['starting', 'stopped', 'error']) {
        const observed = bridge.checkStatus({ version: '1.0.0', state, enabled: true,
            address: '192.0.2.2:6801', clientConnected: true });
        assert.strictEqual(observed.hotspotReady, false);
        assert.strictEqual(observed.clientConnected, false);
        assert.strictEqual(bridge.connectionStage(observed), 'BRIDGE_NOT_READY');
    }
    await assert.rejects(bridge.readStatus({ http: mockTransport(503, '{}') }));
    await assert.rejects(bridge.readStatus({ http: mockTransport(200, 'not json') }));
    await assert.rejects(bridge.readStatus({ http: mockTransport(200, 'x'.repeat(16385)) }));
    await assert.rejects(bridge.readStatus({ http: mockTransport(200, '{}', { error: true }) }));
    console.log('PASS: MHD+ bridge observer remains read-only, bounded and BM3-only');
}
main().catch(err => { console.error(err); process.exitCode = 1; });
