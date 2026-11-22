'use strict';
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const bridge = require('../src/bridge-status');
// Prevent a tested observer from diverging from the one actually shipped on iDrive.
assert.strictEqual(
    fs.readFileSync(path.join(__dirname, '../src/bridge-status.js'), 'utf8'),
    fs.readFileSync(path.join(__dirname, '../package/src/bridge-status.js'), 'utf8'),
    'Packaged bridge source must match tested bridge source'
);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbp-bridge-'));
const socket = path.join(dir, 'mock.sock');
let mode = 'ok';
const server = http.createServer((req, res) => {
    assert.strictEqual(req.method, 'GET');
    assert.strictEqual(req.url, '/status');
    if (mode === 'httpError') { res.writeHead(503); res.end('{}'); return; }
    if (mode === 'badJson') { res.end('not json'); return; }
    if (mode === 'badShape') { res.end(JSON.stringify({version:'1.0.0',enabled:'true',state:'listening'})); return; }
    if (mode === 'badArray') { res.end('[]'); return; }
    if (mode === 'empty') { res.end(''); return; }
    if (mode === 'tooLarge') { res.end('x'.repeat(20000)); return; }
    if (mode === 'tooLargeUtf8') { res.end('ä'.repeat(10000)); return; }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ version: '1.0.0', state: 'listening_unverified', enabled: true,
        address: '192.0.2.2:6801', clientConnected: mode === 'connected' || mode === 'spoofedMhd',
        mhdCompatible: mode === 'spoofedMhd', canFlash: mode === 'spoofedMhd' }));
});
(async () => {
    try {
        await new Promise((resolve, reject) => server.listen(socket, e => e ? reject(e) : resolve()));
        let st = await bridge.readStatus({socketPath:socket});
        assert.strictEqual(st.installed, true);
        assert.strictEqual(st.version, '1.0.0');
        assert.strictEqual(st.state, 'listening_unverified');
        assert.strictEqual(st.hotspotReady, true);
        assert.strictEqual(st.mhdCompatible, false);
        assert.strictEqual(st.canFlash, false);
        mode = 'connected'; st = await bridge.readStatus({socketPath:socket});
        assert.strictEqual(st.clientConnected, true);
        assert.strictEqual(st.mhdCompatible, false);
        // A service status (or unknown future fields) must never grant ECU flashing.
        mode = 'spoofedMhd'; st = await bridge.readStatus({socketPath:socket});
        assert.strictEqual(st.clientConnected, true);
        assert.strictEqual(st.mhdCompatible, false);
        assert.strictEqual(st.canFlash, false);
        assert.strictEqual(st.installed, true);
        assert.strictEqual(st.hotspotReady, true);
        for (const m of ['httpError', 'badJson', 'badShape', 'badArray', 'empty', 'tooLarge', 'tooLargeUtf8']) {
            mode = m;
            await assert.rejects(bridge.readStatus({socketPath:socket}));
        }
        await assert.rejects(bridge.readStatus({socketPath:path.join(dir,'missing.sock')}));
        console.log('PASS: read-only status, connected client, BM3-only limitations, failure handling');
    } finally {
        await new Promise(resolve => server.close(resolve));
        fs.rmSync ? fs.rmSync(dir,{recursive:true,force:true}) : fs.rmdirSync(dir,{recursive:true});
    }
})().catch(e => { console.error(e); process.exitCode=1; server.close(); });
