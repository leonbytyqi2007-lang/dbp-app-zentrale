'use strict';
/**
 * DBPerformance diagnostic-bridge *status observer*, for Noahbg OBD Bridge 1.0.0.
 * GET /status on its documented, local Unix control socket ONLY. No vehicle
 * frames, no HTTP listener, no enable/probe/flash requests, no modifications to
 * Noahbg's service. This cannot establish MHD client compatibility.
 * Target: Node 8+ (BMW ID7 runtime); exported for offline loopback tests.
 */
const http = require('http');
const DEFAULT_SOCKET = '/run/mgu-obd-adapter/control.sock';
const MAX_BYTES = 16384;

function clean(value, size) {
    return typeof value === 'string' ? value.replace(/[^a-zA-Z0-9_. -]/g, '').slice(0, size || 60) : '';
}
function isServing(state) {
    return state === 'running' || state === 'listening_unverified';
}
function checkStatus(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value.version !== 'string' ||
        typeof value.state !== 'string' || typeof value.enabled !== 'boolean')
        throw new Error('invalid bridge status response');
    if (!/^[0-9]+(?:\.[0-9]+){1,2}$/.test(value.version) ||
        !value.state.trim() || value.state.length > 48)
        throw new Error('unrecognized bridge status fields');
    return {
        installed: true,
        version: clean(value.version, 16),
        state: clean(value.state, 48),
        enabled: value.enabled,
        hotspotReady: typeof value.address === 'string' && value.address.trim().length > 0 && value.enabled && isServing(value.state),
        clientConnected: value.clientConnected === true && value.enabled && isServing(value.state),
        // Source release 1.0.0 supports BM3 read protocol only; never label as MHD.
        mhdCompatible: false,
        canFlash: false
    };
}
// Distinguish service health from verified MHD connectivity before exposing any UI status.
function connectionStage(status) {
    if (!status || status.installed !== true) return 'BRIDGE_NOT_DETECTED';
    if (!status.enabled || !status.hotspotReady) return 'BRIDGE_NOT_READY';
    if (!status.clientConnected) return 'AWAITING_DIAGNOSTIC_CLIENT';
    // Noahbg's connected client can be BM3; never promote it to MHD readiness.
    return 'DIAGNOSTIC_CLIENT_UNKNOWN';
}
function readStatus(options) {
    options = options || {};
    const socketPath = options.socketPath || DEFAULT_SOCKET;
    const transport = options.http || http;
    const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
        ? options.timeoutMs : 2500;
    return new Promise((resolve, reject) => {
        let done = false;
        let req;
        function finish(err, result) {
            if (done) return;
            done = true;
            if (err) reject(err);
            else resolve(result);
        }
        try {
            req = transport.request({ socketPath, method: 'GET', path: '/status',
                headers: { 'Accept': 'application/json' } }, res => {
                if (res.statusCode !== 200) { res.resume(); finish(new Error('bridge status unavailable')); return; }
                let data = '';
                let receivedBytes = 0;
                res.setEncoding('utf8');
                res.on('data', chunk => {
                    if (done) return;
                    receivedBytes += Buffer.byteLength(chunk, 'utf8');
                    if (receivedBytes > MAX_BYTES) {
                        finish(new Error('oversized bridge status'));
                        req.destroy();
                        return;
                    }
                    data += chunk;
                });
                res.on('error', finish);
                res.on('end', () => {
                    if (done) return;
                    try { finish(null, checkStatus(JSON.parse(data))); }
                    catch (e) { finish(e); }
                });
            });
            req.on('error', finish);
            req.setTimeout(timeoutMs, () => {
                req.destroy(); finish(new Error('bridge status timeout'));
            });
            req.end();
        } catch (e) { finish(e); }
    });
}
module.exports = { DEFAULT_SOCKET, checkStatus, connectionStage, readStatus };
