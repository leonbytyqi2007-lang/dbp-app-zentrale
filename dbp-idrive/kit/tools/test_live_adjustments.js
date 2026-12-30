'use strict';

// Live Adjustments tune functions against in-memory DMEs, per "Tuning software" setting: Off, MHD
// (echo), BM3 (synthetic ROM, memory + read-back), the wrong tune and an untuned DME. No SDK, vehicle or capture needed:
//   node kit/tools/test_live_adjustments.js

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { TuneControl } = require('../../apps/live_adjustments/tune');
const { parseTune } = require('../../apps/live_adjustments/mhd');

function dme(kind) {
    const calls = [];
    const memory = { D001D006: [1, 1], D001D099: [0], D001D116: Array(24).fill(0) };   // BM3 ROM 011000 layout
    const mhd = { map: 0, rom: [0x08, 0, 0, 0x5C, 0x64, 0x14, 0x6E, 0x06], cal: [0x0D, 0, 0, 1, 2, 3, 4, 5],       // MHD's active map in the DME's memory
        name: 'x1 v1.0 stg1 91_95 - 93 100 - E30 60 - 95 80-1', mute: false };
    let inflight = 0;
    const physical = async (target, sid, data) => {
        // one_unit.js: the engine unit's index, and whether a second one answers (not in calls)
        if (sid === 0x22 && data[0] === 0xF1 && data[1] === 0x50) {
            d.asked.push(target);
            const r = target === 0x12 ? d.master : d.second;
            return typeof r === 'function' ? r() : r;
        }
        assert.strictEqual(target, 0x12);
        calls.push([sid].concat(data).map((b) => b.toString(16).padStart(2, '0')).join(' '));
        d.maxInflight = Math.max(d.maxInflight, ++inflight);
        await new Promise(setImmediate);                                // the DME answers later
        inflight--;
        const addr = () => Buffer.from(data.slice(1, 5)).toString('hex').toUpperCase();
        if (kind === 'bm3') {
            if (sid === 0x2C) return [0x6C, data[0], 0xF3, 0x01];
            if (sid === 0x22) {
                const marker = Buffer.alloc(255);
                marker.write('BM3_R#011000#');
                return [0x62, 0xF3, 0x01].concat(Array.from(marker));
            }
            if (sid === 0x23) return [0x63].concat(memory[addr()].slice(0, data[5]));
            if (sid === 0x3D) { memory[addr()] = data.slice(6); return [0x7D]; }
            if (sid === 0x2E) return [0x6E].concat(data.slice(0, 2));
        }
        if (sid === 0x2C) return [0x7F, 0x2C, 0x33];                    // no BM3 ROM (as on an MHD car)
        if (kind === 'mhd' && sid === 0x2F) { if (data[0] === 1) mhd.map = data[1]; return [0x6F].concat(data); }  // MHD-style: echo
        if (kind === 'mhd' && sid === 0x22 && data[0] === 0xF1 && data[1] === 0x01) return [0x62, 0xF1, 0x01].concat(Array(17).fill(1), mhd.rom, mhd.cal);
        if (kind === 'mhd' && sid === 0x31) return mhd.mute ? null : [0x71].concat(data.slice(0, 3), Array(60).fill(0x5F), [...Buffer.from(mhd.name.padEnd(64, '\0'))]);
        if (kind === 'mhd' && sid === 0x23) return addr() === 'B00060FD' ? [0x63, mhd.map] : [0x7F, 0x23, 0x31];
        return [0x7F, sid, 0x31];                                       // untuned: requestOutOfRange
    };
    // the app's DiagLink, reduced to what tune.js uses
    const link = {
        available: true,
        onAvailable() {},
        diag: { available: true, physical },
        async sendToDme(sid, data) {
            const r = await physical(0x12, sid, data);
            if (!r || !r.length) return { ok: false, reason: 'timeout' };
            if (r[0] === 0x7F) return { ok: false, nrc: r[2], reason: 'NRC ' + r[2].toString(16) };
            return { ok: true, sid: r[0], data: r.slice(1) };
        },
    };
    const d = { calls, memory, mhd, link, maxInflight: 0, asked: [], master: [0x62, 0xF1, 0x50, 0x0F, 0x26, 0xE8], second: null };
    return d;
}

async function setup(kind, tuner, available, rpm) {
    const d = dme(kind);
    if (available === false) d.link.available = false;
    const ctx = { settings: { get: (k) => (k === 'tuner' ? tuner : undefined) },
        log: { info() {}, warn() {}, error() {} }, spec: { config: { bm3MarkerAddress: '807FFE50' } } };
    const engine = { value: rpm === undefined ? 800 : rpm, rpm() { return this.value; } };   // engine running by default
    const tune = new TuneControl(ctx, engine);
    await tune.start(d.link);
    return { tune, d, ctx, engine };
}
const NONE = { map: false, cooling: false, burbles: false, asd: false, valet: false };

/** The PIN in front of the Engine Map tab (pin.js): choose, confirm, unlock, wrong tries, off only with the PIN. */
function pinChecks() {
    const { PinLock, WAIT_MS } = require('../../apps/live_adjustments/pin');
    const vals = { mapPin: false, mapPinCode: {} };
    let clock = 1000;
    let pin = null;
    const set = (k, v) => { vals[k] = v; pin.settingChanged(k, v); };
    pin = new PinLock({ get: (k) => vals[k], set, now: () => clock });
    const type = (d) => String(d).split('').forEach((c) => pin.digit(Number(c)));
    assert.strictEqual(pin.locked(), false, 'locked with the setting off');
    set('mapPin', true);
    assert.strictEqual(pin.locked(), true);
    assert.strictEqual(pin.view().mode, 'choose');
    type('1234'); assert.strictEqual(pin.view().mode, 'again');
    type('9999'); assert.strictEqual(pin.view().mode, 'choose', 'two different PINs were taken');
    type('1234'); type('1234');
    assert.strictEqual(pin.locked(), false, 'not open after choosing');
    assert(vals.mapPinCode.hash && !JSON.stringify(vals.mapPinCode).includes('1234'), 'the PIN is saved as it was typed');
    pin.lock();
    assert.strictEqual(pin.locked(), true, 'still open after leaving the screen');
    type('12'); pin.back(); type('235');            // 1235: wrong
    assert.strictEqual(pin.locked(), true, 'Delete did not take the digit back');
    assert(/4 tries left/.test(pin.view().msg));
    assert.strictEqual(pin.view('Burbles').title, 'Burbles is locked');
    type('1234'); assert.strictEqual(pin.locked(), false, 'the right PIN did not open it');
    pin.lock();
    for (let i = 0; i < 5; i++) type('0000');
    assert(pin.view().wait > 0, 'no wait after 5 wrong PINs');
    type('1234'); assert.strictEqual(pin.locked(), true, 'taken during the wait');
    clock += WAIT_MS + 1;
    type('1234'); assert.strictEqual(pin.locked(), false);
    // off while locked: back on until the PIN; off while open: at once
    pin.lock();
    set('mapPin', false);
    assert.strictEqual(vals.mapPin, true, 'turned off without the PIN');
    assert.strictEqual(pin.view().title, 'Enter the PIN to turn the lock off');
    type('1234');
    assert.strictEqual(vals.mapPin, false);
    assert.deepStrictEqual(vals.mapPinCode, {}, 'the PIN outlived the lock');
    set('mapPin', true); type('5555'); type('5555');
    set('mapPin', false);
    assert.strictEqual(vals.mapPin, false, 'open: not off at once');
    assert.deepStrictEqual(vals.mapPinCode, {});
}

/** cancel_hold.js: the cruise Cancel key held 4 s, seen in the BDC's key status (read only), opens the exhaust flap. */
async function cancelHoldChecks() {
    const { CancelHold } = require('../../apps/live_adjustments/cancel_hold');
    const rig = (values) => {
        let clock = 0, fired = 0, open = true, busy = false;
        const listeners = [], vals = Object.assign({}, values), calls = [];
        const settings = { get: (k) => vals[k], set: (k, v) => { vals[k] = v; listeners.forEach((fn) => fn(k, v)); }, onChange: (fn) => listeners.push(fn) };
        const link = { available: true, read: async (addr, did) => { calls.push([addr, did]); return null; } };
        const quiet = { info() {}, warn() {}, error() {} };
        const h = new CancelHold({ log: quiet, settings }, { fireFlap: () => { fired++; }, flapWindow: () => open, quiet: () => busy, now: () => clock, link, setTimer: () => null });
        h.start();
        const feed = async (bytes, ms) => { clock += ms === undefined ? 250 : ms; h.onReply(bytes); await Promise.resolve(); await Promise.resolve(); };
        return { h, vals, calls, feed, fired: () => fired, setOpen: (o) => { open = o; }, setBusy: (b) => { busy = b; } };
    };
    const E4B4 = (changes) => { const b = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xFD, 0xFD, 0xFD, 0, 0, 0]; Object.keys(changes || {}).forEach((i) => { b[i] = changes[i]; }); return [0x62, 0xE4, 0xB4].concat(b); };
    const D081 = (changes) => { const b = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; Object.keys(changes || {}).forEach((i) => { b[i] = changes[i]; }); return [0x62, 0xD0, 0x81].concat(b); };

    // Off (default): the BDC is not read at all
    let r = rig({});
    await r.h.poll();
    assert.deepStrictEqual(r.calls, [], 'setting off: the BDC was read');

    // BDC_G05: D081 refused -> E4B4; Cancel (STAT_FGR_OFF, byte 5) held 4 s fires once, no learning
    r = rig({ cancelWheel: 'flap' });
    await r.h.poll();
    assert(r.calls.every((c) => c[0] === 0x40), 'only the BDC is asked');
    r.h.onReply([0x7F, 0x22, 0x31]);
    r.calls.length = 0; await r.h.poll();
    assert.deepStrictEqual(r.calls[r.calls.length - 1], [0x40, 0xE4B4], 'E4B4 after D081 was refused');
    await r.feed(E4B4());                                                    // idle
    for (let i = 0; i < 12; i++) await r.feed(E4B4({ 5: 1 }));              // 3 s
    await r.feed(E4B4());
    assert.strictEqual(r.fired(), 0, 'a 3 s hold fired');
    for (let i = 0; i < 18; i++) await r.feed(E4B4({ 5: 1 }));              // 4.25 s
    assert.strictEqual(r.fired(), 1, 'a 4 s hold did not fire');
    for (let i = 0; i < 30; i++) await r.feed(E4B4({ 5: 1 }));
    assert.strictEqual(r.fired(), 1, 'one fire per hold');
    await r.feed(E4B4());
    for (let i = 0; i < 20; i++) await r.feed(E4B4({ 15: 1 }));             // LIM: the limiter, not used
    assert.strictEqual(r.fired(), 1, 'LIM fired');
    r.h.onReply(null);
    assert.strictEqual(r.h.supported, true, 'a missed reply changed the state');

    // ignition off: not read, a hold in progress is dropped; back on: read again
    await r.feed(E4B4());
    for (let i = 0; i < 8; i++) await r.feed(E4B4({ 5: 1 }));               // 2 s held...
    r.setOpen(false); r.calls.length = 0; await r.h.poll();
    assert.deepStrictEqual(r.calls, [], 'ignition off: the BDC was read');
    assert(/ignition on$/.test(r.h.view().text), r.h.view().text);
    r.setOpen(true); await r.h.poll();
    assert.deepStrictEqual(r.calls[r.calls.length - 1], [0x40, 0xE4B4], 'ignition on again: not read');
    for (let i = 0; i < 9; i++) await r.feed(E4B4({ 5: 1 }));               // ...2.25 s more: not 4 s in one go
    assert.strictEqual(r.fired(), 1, 'a hold split by a pause fired');
    r.setOpen(false); r.h.settings.set('cancelWheel', 'learn'); r.calls.length = 0; await r.h.poll();
    assert.deepStrictEqual(r.calls, [], 'learning with the ignition off: the BDC was read');
    r.h.settings.set('cancelWheel', 'flap'); r.setOpen(true);

    // another request of this app is out (#318: the transport takes one request at a time): not read
    r.setBusy(true); r.calls.length = 0; await r.h.poll();
    assert.deepStrictEqual(r.calls, [], 'the BDC was read while another request was out');
    r.setBusy(false); await r.h.poll();
    assert(r.calls.length > 0, 'not read again after the other request');

    // the setting's 2 s: fires at 2 s, not before
    r.vals.cancelWheelHold = '2'; await r.feed(E4B4(), 10000);
    const before = r.fired();
    for (let i = 0; i < 8; i++) await r.feed(E4B4({ 5: 1 }));
    assert.strictEqual(r.fired(), before, '2 s: fired too soon');
    await r.feed(E4B4({ 5: 1 }));
    assert.strictEqual(r.fired(), before + 1, 'a 2 s hold did not fire');
    await r.feed(E4B4()); assert(/Hold Cancel 2 s/.test(r.h.view().text), r.h.view().text);

    // BDC_G11 (D081): learned once - the field that goes back on release; a latched one is left out
    r = rig({ cancelWheel: 'learn' });
    await r.feed(D081());
    for (let i = 0; i < 8; i++) await r.feed(D081({ 3: 1, 12: 2 }));
    await r.feed(D081({ 12: 2 }));
    assert.strictEqual(r.vals.cancelWheelKey, 'D081:3=01');
    assert.strictEqual(r.vals.cancelWheel, 'flap', 'learning switches the hold on');

    // a BDC that refuses both: says so and stops asking; a settings change looks again
    r = rig({ cancelWheel: 'flap' });
    r.h.onReply([0x7F, 0x22, 0x31]); r.h.onReply([0x7F, 0x22, 0x31]);
    assert.strictEqual(r.h.supported, false);
    assert(/does not report/.test(r.h.view().text), r.h.view().text);
    r.calls.length = 0; await r.h.poll();
    assert.deepStrictEqual(r.calls, [], 'refused: asked again');
    r.h.settings.set('cancelWheel', 'learn');
    assert.strictEqual(r.h.supported, null, 'a settings change did not look again');

    // read only: the module talks to the car through the kit's ReadOnlyDiag only
    const src = fs.readFileSync(path.join(__dirname, '../../apps/live_adjustments/cancel_hold.js'), 'utf8');
    assert(/require\('\.\/kit\/readonly-diag'\)/.test(src) && !/require\('\.\/(kit\/diag|diaglink|controller)'\)/.test(src), 'cancel_hold.js is not read only');
}

(async () => {
    // Off (the default) - and an unknown value counts as Off: nothing is sent, no tune tab.
    for (const v of ['off', undefined, 'on', 'mgflasher']) {
        const s = await setup('mhd', v);
        assert.deepStrictEqual(s.tune.features(), NONE);
        await s.tune.setMap(2); await s.tune.setCooling(true); await s.tune.applyBurbles(false); await s.tune.setAsd(true);
        assert.deepStrictEqual(s.d.calls, [], 'tuner ' + v + ' sent something');
    }

    // MHD: map + cooling; nothing sent on start; the active map is read for its tab; a press counts on the DME's echo.
    const MAP_READ = '23 24 b0 00 60 fd 00 01';
    let s = await setup('mhd', 'mhd');
    assert.deepStrictEqual(s.d.calls, []);
    await s.tune.readMap();
    assert.deepStrictEqual(s.d.calls.slice(0, 2), ['22 f1 01', MAP_READ]);
    assert.strictEqual(s.tune.map, 1);
    assert.strictEqual(s.tune.mapConfirmed, true);
    assert.deepStrictEqual(s.tune.features(), { map: true, cooling: true, burbles: false, asd: false, valet: false });
    await s.tune.setMap(2);
    assert.strictEqual(s.d.calls[s.d.calls.length - 1], '2f 01 01');               // map N = N - 1
    assert.strictEqual(s.tune.map, 2);
    assert.strictEqual(s.tune.mapConfirmed, false);                 // until it is read again
    await s.tune.setCooling(true);
    assert.strictEqual(s.d.calls[s.d.calls.length - 1], '2f 03 01');
    assert.strictEqual(s.tune.cooling, 'ON');
    let sent = s.d.calls.length;
    await s.tune.applyBurbles(false); await s.tune.setAsd(true);   // not MHD features
    assert.strictEqual(s.d.calls.length, sent);
    assert.strictEqual(s.tune.noteType, 'warn');
    assert(!s.d.calls.some((c) => /^(2c|3d|3e|2e)/.test(c)), 'MHD never gets a BM3 request');

    // The map changed in MHD's own menu shows on the next read; not straight after a command, nor over a newer press.
    s = await setup('mhd', 'mhd');
    s.d.mhd.map = 3;
    assert.strictEqual(await s.tune.readMap(), true);
    assert.strictEqual(s.tune.map, 4);
    const old = s.tune.readMap();
    await s.tune.setMap(2);
    assert.strictEqual(await old, false);
    s.d.mhd.map = 3;
    await s.tune.readMap();
    assert.strictEqual(s.tune.map, 2, 'a read straight after the command replaced the map picked');
    s.tune._mapChange = 0;
    await s.tune.readMap();
    assert.strictEqual(s.tune.map, 4);
    assert.strictEqual(s.tune.note, null, 'the note about map 2 outlived it');
    // another ROM: its memory is not read; a value out of range is not a map
    for (const bad of [(m) => { m.rom = [0x08, 0, 0, 0x30, 0x76, 1, 2, 3]; }, (m) => { m.map = 7; }]) {
        const d = dme('mhd'); bad(d.mhd);
        const tune = new TuneControl(s.ctx, s.engine);
        await tune.start(d.link);
        await tune.readMap();
        assert.strictEqual(tune.map, null);
        if (d.mhd.map !== 7) assert(!d.calls.some((c) => c.startsWith('23')), 'read the memory of another ROM');
    }

    // The tune's name: asked once with the map, again when the app is opened; each map's fuel and power, or the name.
    const NAME = '31 01 02 05 0d 00 00 01 02 03 04 05', named = () => s.d.calls.filter((c) => c === NAME).length;
    s = await setup('mhd', 'mhd');
    s.d.mhd.mute = true;
    await s.tune.readMap();
    assert.strictEqual(s.tune.info, null);
    s.d.mhd.mute = false;
    assert.strictEqual(await s.tune.readMap(), true, 'the name came: painted');
    assert.deepStrictEqual(s.tune.view().info, { maps: [{ fuel: '91 oct / 95 RON', power: 100 }, { fuel: '93 oct / 98 RON', power: 100 },
        { fuel: 'E30', power: 60 }, { fuel: '95 oct / 102 RON', power: 80 }] });
    assert.strictEqual(await s.tune.readMap(), false);
    assert.strictEqual(named(), 2, 'asked again once it was known');
    s.d.mhd.name = 'My_Tune v3.bin';
    s.d.mhd.cal = [0x0D, 0, 0, 1, 2, 3, 4, 6];
    const before = s.d.calls.length;
    s.tune.opened();                                                // flashed since: the app opened again
    assert.strictEqual(s.tune.info, null, 'the old tune still shown');
    assert.strictEqual(s.d.calls.length, before, 'opening sent something');
    await s.tune.readMap();
    assert.strictEqual(s.d.calls[s.d.calls.length - 1], '31 01 02 05 0d 00 00 01 02 03 04 06', 'the new calibration');
    assert.deepStrictEqual(s.tune.info, { name: 'My_Tune v3' });
    // a custom file's name can hold its owner's name or VIN, and logs get posted: never in the log
    const said = [], logged = (m) => said.push(m);
    s.tune.link.log = { info: logged, warn: logged };
    s.tune.opened();
    await s.tune.readMap();
    assert(said.some((m) => /MHD tune: a name/.test(m)) && !/My_Tune/.test(said.join()), 'the name in the log: ' + said.join(' | '));
    const pad = (n) => n.padEnd(64, '\0');
    assert.deepStrictEqual([pad(''), '_'.repeat(64), pad('#DME_86T0#CX'), pad('G20_AWD______')].map(parseTune), [null, null, null, null], 'not a tune name');
    assert.deepStrictEqual(parseTune(pad('G20__stage2 #4.bin')), { name: 'G20__stage2 #4' });
    assert.deepStrictEqual(parseTune(pad('v1 Stage 2 - 93 100')), { name: 'v1 Stage 2 - 93 100' }, 'not four maps');

    // A second press while a command is in flight is not sent (it would share the first one's echo).
    s = await setup('mhd', 'mhd');
    s.d.calls.length = 0;
    await Promise.all([s.tune.setMap(2), s.tune.setMap(3), s.tune.setCooling(true)]);
    assert.deepStrictEqual(s.d.calls, ['2f 01 01'], 'a second MHD press went out during a command');
    assert.strictEqual(s.tune.map, 2);
    assert.strictEqual(s.tune.cooling, null);

    // Max Cooling ON needs the engine running (live rpm over 500); OFF is always allowed.
    for (const r of [null, 0, 450, 500]) {
        s = await setup('mhd', 'mhd', true, r);
        s.d.calls.length = 0;
        await s.tune.setCooling(true);
        assert.deepStrictEqual(s.d.calls, [], 'cooling on sent at rpm ' + r);
        assert.strictEqual(s.tune.cooling, null);
        assert.strictEqual(s.tune.noteType, 'warn');
        assert(/Start the engine/.test(s.tune.note));
        await s.tune.setCooling(false);
        assert.strictEqual(s.d.calls[s.d.calls.length - 1], '2f 03 00', 'cooling off must always be sendable');
    }
    s = await setup('mhd', 'mhd', true, 501);
    await s.tune.setCooling(true);
    assert.strictEqual(s.d.calls[s.d.calls.length - 1], '2f 03 01');
    s.engine.value = 300; s.d.calls.length = 0;                    // engine stopped since
    await s.tune.setCooling(true);
    assert.deepStrictEqual(s.d.calls, []);
    await s.tune.setMap(3);                                         // the map is not rpm-gated
    assert.strictEqual(s.d.calls[s.d.calls.length - 1], '2f 01 02');

    // BM3: map and burbles written to memory and confirmed by read-back; ASD; no cooling.
    s = await setup('bm3', 'bm3');
    assert.deepStrictEqual(s.tune.features(), { map: true, cooling: false, burbles: true, asd: true, valet: false });
    assert.strictEqual(s.tune.map, 2);
    assert.strictEqual(s.tune.mapConfirmed, true);
    await s.tune.setMap(4);
    assert.deepStrictEqual(s.d.memory.D001D006, [3, 1]);
    assert.strictEqual(s.tune.map, 4);
    s.tune.stepAggression(0.5); s.tune.stepAggression(0.5);         // -/+ send nothing
    await s.tune.applyBurbles(false);
    assert.deepStrictEqual(s.d.memory.D001D116, Array(24).fill(0xFB));
    assert.strictEqual(s.tune.burbles, '2.5');
    await s.tune.applyBurbles(true);
    assert.strictEqual(s.tune.burbles, 'off');
    await s.tune.setAsd(false);
    assert.strictEqual(s.d.calls[s.d.calls.length - 1], '2e 5f fd 01');
    assert.strictEqual(s.tune.asd, false);
    sent = s.d.calls.length;
    await s.tune.setCooling(true);                                  // not a BM3 feature
    assert.strictEqual(s.d.calls.length, sent);
    assert(!s.d.calls.some((c) => c.startsWith('2f 01') || c.startsWith('2f 03')), 'a BM3 DME never gets an MHD command');

    // BM3 picked, but the DME has no BM3 ROM: identification fails, no memory is written.
    // MG Flasher: five maps, sent as tester F4 with the sum; a map counts only on the DME's 6E
    {
        const sent = [], replies = [];
        const mgf = async () => {
            const m = await setup('stock', 'mgf');
            assert.deepStrictEqual(m.d.calls, [], 'MG Flasher: something sent before a press');
            m.d.link.sendToDme = async (sid, data, ms, opts) => { sent.push([sid].concat(data, opts.source)); return replies.length > 1 ? replies.shift() : replies[0]; };
            return m.tune;
        };
        const took = { ok: true, sid: 0x6E, data: [0x69, 0x45] }, no = (nrc) => ({ ok: false, nrc, reason: 'x' });
        const g = await mgf();
        assert.deepStrictEqual(g.features(), Object.assign({}, NONE, { map: true, burbles: true, cooling: true, valet: true }));
        assert.strictEqual(g.view().maps, 5);
        replies.push(no(0x21), took);
        await g.setMap(3);
        assert.deepStrictEqual(sent, [[0x2E, 0x69, 0x45, 0x02, 0xB0, 0xF4], [0x2E, 0x69, 0x45, 0x02, 0xB0, 0xF4]], 'MG Flasher: busy asked again');
        assert.strictEqual(g.map, 3); assert.strictEqual(g.mapConfirmed, false); assert.strictEqual(g.noteType, 'go');
        for (const [r, re] of [[no(0x69), /may not have changed/], [{ ok: false, reason: 'timeout' }, /no answer/], [no(0x31), /Not available/]]) {
            replies.length = 0; replies.push(took); await g.setMap(1); assert.strictEqual(g.map, 1);
            replies.length = 0; replies.push(r); await g.setMap(5);
            assert.strictEqual(g.map, null, 'MG Flasher: a map shown that was not taken'); assert.strictEqual(g.noteType, 'warn'); assert(re.test(g.note), g.note);
        }
        sent.length = 0;
        await g.setMap(6);
        assert.deepStrictEqual(sent, [], 'MG Flasher: sent out of range');
        // the burble slot, Max Cooling and valet: each its own id with the sum; shown only once the DME took it
        replies.length = 0; replies.push(took);
        await g.setSlot(5); await g.setCooling(false); await g.setValet(true); await g.setValet(false);
        assert.deepStrictEqual(sent, [[0x2E, 0x69, 0x46, 5, 0xB4, 0xF4], [0x2E, 0x69, 0x47, 0, 0xB0, 0xF4], [0x2E, 0x69, 0x4A, 1, 0xB4, 0xF4], [0x2E, 0x69, 0x4A, 0, 0xB3, 0xF4]]);
        assert.deepStrictEqual([g.view().slot, g.view().cooling, g.view().valet], [5, 'OFF', false]);
        replies.length = 0; replies.push(no(0x31));
        await g.setSlot(2); await g.setValet(true);
        assert.deepStrictEqual([g.view().slot, g.view().valet], [null, null], 'MG Flasher: shown though not taken');
        sent.length = 0;
        await g.setSlot(6); await g.setSlot(-1);
        await g.applyBurbles(false);
        assert.deepStrictEqual(sent, []);
    }

    // never one bank only: map and burbles go out only when the engine certainly has one engine unit, on every tune
    {
        const { ONE, TWO } = require('../../apps/live_adjustments/one_unit');
        const table = JSON.parse(fs.readFileSync(path.join(__dirname, '../../apps/live_data/builtin/sgbd_index.json'), 'utf8'));
        const at = (u) => Object.keys(table).filter((k) => k.startsWith(u + ' ')).map((k) => k.slice(3)).sort();
        assert.deepStrictEqual(TWO.slice().sort(), at('13'), 'the engines with a second unit');
        assert.deepStrictEqual(ONE.slice().sort(), at('12').filter((x) => TWO.indexOf(x) < 0), 'the engines with one');
        const idx = (h) => [0x62, 0xF1, 0x50].concat(Array.from(Buffer.from(h, 'hex')));
        const cases = TWO.map((h) => [h, (d) => { d.master = idx(h); }, /two engine units/]).concat([
            ['an index not listed', (d) => { d.master = idx('0FFFFF'); }, /not known/],
            ['0x13 answers', (d) => { d.second = idx('0F26E8'); }, /two engine units/],
            ['0x13 refuses', (d) => { d.second = [0x7F, 0x22, 0x31]; }, /two engine units/],
            ['0x13 answers the second time only', (d) => { let n = 0; d.second = () => (++n === 2 ? idx('0F242C') : null); }, /two engine units/],
            ['0x13 not reached', (d) => { d.second = () => { throw new Error('transport refused'); }; }, /transport/],
            ['the DME silent', (d) => { d.master = null; }, /No answer/],
            ['the DME refuses its index', (d) => { d.master = [0x7F, 0x22, 0x22]; }, /No answer/],
            ['the DME silent after 0x13', (d) => { let n = 0; d.master = () => (++n === 1 ? idx('0F26E8') : null); }, /No answer/],
        ]);
        const WRITES = /^(2f 01|2e|3d|3e)/;
        for (const [kind, tuner] of [['mhd', 'mhd'], ['bm3', 'bm3'], ['stock', 'mgf']]) {
            for (const [name, set, re] of cases) {
                const m = await setup(kind, tuner);
                set(m.d);
                await m.tune.setMap(2);
                assert(re.test(m.tune.note), tuner + ' ' + name + ': ' + m.tune.note); assert.strictEqual(m.tune.noteType, 'warn');
                if (tuner === 'bm3') { await m.tune.applyBurbles(false); assert(re.test(m.tune.note)); await m.tune.applyBurbles(true); }
                if (tuner === 'mgf') {
                    m.tune.rpm = () => 900;
                    for (const go of [() => m.tune.setSlot(2), () => m.tune.setCooling(true), () => m.tune.setValet(true)]) { m.tune.note = ''; await go(); assert(re.test(m.tune.note), name + ': ' + m.tune.note); }
                }
                assert(!m.d.calls.some((c) => WRITES.test(c)), tuner + ' ' + name + ': written all the same');
            }
        }
        const one = await setup('mhd', 'mhd');
        await one.tune.setMap(2); await one.tune.setMap(3);
        assert.strictEqual(one.tune.map, 3);
        assert.deepStrictEqual(one.d.asked, [0x12, 0x13, 0x13, 0x12], 'one unit: asked once, then sent');
    }

    s = await setup('mhd', 'bm3');
    assert.strictEqual(s.tune.noteType, 'warn');
    await s.tune.setMap(3); await s.tune.applyBurbles(false);
    assert(!s.d.calls.some((c) => /^(3d|3e)/.test(c)), 'no memory write without a verified BM3 ROM');
    assert.strictEqual(s.tune.map, null);

    // MHD picked on an untuned DME: it refuses, nothing is recorded as done.
    s = await setup('stock', 'mhd');
    await s.tune.setMap(1);
    assert.strictEqual(s.tune.note, 'Not available on this car');
    assert.strictEqual(s.tune.map, null);
    await s.tune.setCooling(true);
    assert.strictEqual(s.tune.cooling, null);

    // The diagnostic link comes up after the app started: nothing before, BM3 identified after.
    s = await setup('bm3', 'bm3', false);
    assert.deepStrictEqual(s.d.calls, []);
    assert.strictEqual(s.tune.note, 'Waiting for the diagnostic link');
    s.d.link.available = true;
    await s.tune.refresh();
    assert.strictEqual(s.tune.map, 2);

    // One DME conversation at a time (BM3's 0x63 replies carry no address): a refresh waits for the
    // command in flight, two refreshes run as one, and a press during a refresh is not sent.
    s = await setup('bm3', 'bm3');
    s.d.maxInflight = 0;
    const press = s.tune.setMap(4), again = s.tune.refresh();
    await s.tune.setMap(1);
    await Promise.all([press, again]);
    assert.strictEqual(s.d.maxInflight, 1, 'a refresh ran alongside a command');
    assert.deepStrictEqual(s.d.memory.D001D006, [3, 1]);
    assert.strictEqual(s.tune.map, 4);
    assert.strictEqual(s.tune.busy, false);
    s.d.calls.length = 0; s.d.maxInflight = 0;
    await Promise.all([s.tune.refresh(), s.tune.refresh()]);
    assert.strictEqual(s.d.maxInflight, 1, 'two refreshes overlapped');
    assert.strictEqual(s.d.calls.filter((c) => c === '2c 03 f3 01').length, 1);
    assert.strictEqual(s.d.calls.filter((c) => c.startsWith('2c 02')).length, 1);
    const pending = s.tune.refresh();
    assert.strictEqual(s.tune.view().busy, true);
    await s.tune.applyBurbles(false);
    assert.strictEqual(s.tune.view().note, 'Reading the DME - press again in a moment', 'a press during a refresh did nothing on screen');
    await pending;
    assert.notStrictEqual(s.tune.view().note, 'Reading the DME - press again in a moment', 'the busy note outlived the refresh');
    assert(!s.d.calls.some((c) => c.startsWith('3d')), 'a press was sent during a refresh');
    assert.strictEqual(s.tune.verified, true);

    await cancelHoldChecks();
    pinChecks();
    console.log('Live Adjustments tune checks passed (off / MHD echo / cooling rpm gate / BM3 read-back + ASD / wrong tune / untuned / late link / one request at a time / Engine Map PIN).');
})().catch((e) => { console.error(e); process.exit(1); });
