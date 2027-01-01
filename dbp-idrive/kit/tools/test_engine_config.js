'use strict';

// Engine Config's pages and names (apps/live_adjustments) without an SDK, build or car:
//   pages    every page drawn on the recorder, its targets on the screen and none over another; what a press runs;
//   motion   the blade, the valves and the map change by the clock; still when nothing changes;
//   names    typed, kept per tuner; an own keyboard
//   node kit/tools/test_engine_config.js

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = path.join(__dirname, '..', '..'), APP = path.join(ROOT, 'apps', 'live_adjustments'), KIT = path.join(ROOT, 'kit', 'runtime');
const load = Module._load;
Module._load = function (req, parent, isMain) {
    if (req.startsWith('./kit/')) return load.call(this, path.join(KIT, req.slice(6)), parent, isMain);
    return load.call(this, req, parent, isMain);
};
const app = (f) => require(path.join(APP, f));
const UI = app('ui'), PICS = app('pics');
const { Motion, BURN_MS } = app('motion'), { Names, MAX } = app('names');
const G = require(path.join(KIT, 'gauges')), { theme } = require(path.join(KIT, 'themes')), { Recorder } = require(path.join(KIT, 'record'));

const quiet = { info() {}, warn() {}, error() {} };
let n = 0, bad = 0;
async function t(name, fn) { n++; try { await fn(); } catch (e) { bad++; console.log('FAIL  ' + name + ' :: ' + (e && e.stack || e)); } }

const ALL = ['Engine Map', 'Burbles', 'Max Cooling', 'Exhaust Flap', 'Active Sound', 'Valet', 'xDrive', 'xDrive live'];
const TUNE = {
    bm3: { tuner: 'bm3', maps: 4, map: 2, mapConfirmed: true, burbles: '4.5', targetAgg: 4.5, asd: 'ON' },
    mhd: { tuner: 'mhd', maps: 4, map: 1, info: { name: 'Stage 2', maps: [1, 2, 3, 4].map((i) => ({ fuel: '9' + i, power: 100 + i })) }, cooling: 'OFF', rpm: 800, minCoolingRpm: 500 },
    mgf: { tuner: 'mgf', maps: 5, map: 5, slot: 0, cooling: null, valet: true },
};
/** draws a page; -> { targets: { key: run }, texts, chosen } */
function shot(page, tuner, more) {
    const ran = [], acts = {};
    ['oem', 'open', 'close', 'drive', 'names', 'burblesApply', 'burblesOff', 'aggDown', 'aggUp', 'xdriveOn', 'xdriveOff', 'pinBack', 'namesDone', 'peaks'].forEach((k) => { acts[k] = () => ran.push(k); });
    ['map', 'slot', 'cooling', 'asd', 'valet', 'aggSet', 'pinDigit', 'namesPick', 'namesKey'].forEach((k) => { acts[k] = (v) => () => ran.push(k + ':' + v); });
    const cv = new Recorder(UI.W, UI.H, { textScale: 1.164 }), targets = {}, texts = [], target = cv.target.bind(cv), text = cv.text.bind(cv);
    cv.own = true;
    cv.target = (x, y, w, h, run, key, r, look) => { assert.ok(!targets[key], 'two targets ' + key); targets[key] = { x, y, w, h, run }; return target(x, y, w, h, run, key, r, look); };
    cv.text = (s, ...a) => { texts.push(String(s)); return text(s, ...a); };
    UI.draw(cv, G, theme('m_tricolour'), Object.assign({ pages: ALL, page, tune: Object.assign({}, TUNE[tuner]), requested: 'OEM', confirmed: 'UNKNOWN' }, more), acts);
    assert.ok(cv.n > 100);
    return { targets, texts: texts.join('|'), ran, keys: Object.keys(targets) };
}

(async () => {
    const xdrive = { mode: 'AWD', modeFrom: 'dsc', onAvailable: false, checks: [{ label: 'Ignition on', ok: true }, { label: 'x', ok: null }], index: '0F1A30', tested: true, torque: { actual: 120 } };
    const names = () => { const o = { mapNames: {} }, x = new Names({ get: (k) => o[k], set: (k, v) => { o[k] = v; } }); x.o = o; return x; };

    await t('every page of every tune: targets on the page, none over another, all with a run', () => {
        const nm = names(); nm.open('mgf', 'map', 5, 0);
        const pin = { mode: 'enter', title: 'Enter PIN', digits: 1, len: 4, wait: 0, msg: '' };
        const states = [];
        for (const u of ['bm3', 'mhd', 'mgf']) for (const p of ALL) states.push([p, u, { xdrive, xlive: {} }]);
        states.push(['Engine Map', 'bm3', { pin }], ['Engine Map', 'mgf', { names: nm.view() }], ['xDrive live', 'bm3', { xdrive, xlive: { rear: 60, gLat: 2, gLong: -3, steer: 1, yaw: 2, wheels: { FL: 1, FR: -9, RL: 4, RR: null }, axle: 1 } }]);
        for (const [p, u, more] of states) {
            const s = shot(p, u, more), l = s.keys.map((k) => Object.assign({ k }, s.targets[k]));
            l.forEach((a, i) => {
                assert.ok(a.x >= 0 && a.y >= 38 && a.x + a.w <= 1600 && a.y + a.h <= 520, p + ' ' + a.k + ' outside');
                assert.strictEqual(typeof a.run, 'function', a.k);
                l.slice(i + 1).forEach((b) => assert.ok(a.x + a.w <= b.x + 1 || b.x + b.w <= a.x + 1 || a.y + a.h <= b.y + 1 || b.y + b.h <= a.y + 1, p + ' ' + u + ': ' + a.k + ' over ' + b.k));
            });
        }
    });
    await t('a row runs its own command: maps from 1, slots from 0, on / off', () => {
        const press = (s, k) => { s.targets[k].run(); return s.ran.pop(); };
        let s = shot('Engine Map', 'bm3'); assert.deepStrictEqual(['la_map0', 'la_map3', 'la_names'].map((k) => press(s, k)), ['map:1', 'map:4', 'names']); assert.ok(!s.targets.la_map4);
        s = shot('Engine Map', 'mgf'); assert.strictEqual(press(s, 'la_map4'), 'map:5'); assert.ok(/Slot 4 · accepted by the DME/.test(s.texts), s.texts);
        s = shot('Burbles', 'mgf'); assert.strictEqual(press(s, 'la_slot5'), 'slot:5');
        s = shot('Burbles', 'bm3'); assert.deepStrictEqual(['la_agg1', 'la_agg12', 'la_burb0', 'la_burb1', 'la_burb2', 'la_burb3'].map((k) => press(s, k)), ['aggSet:1', 'aggSet:12', 'aggDown', 'aggUp', 'burblesApply', 'burblesOff']);
        s = shot('Max Cooling', 'mhd'); assert.deepStrictEqual([press(s, 'la_coolingOn'), press(s, 'la_coolingOff')], ['cooling:true', 'cooling:false']);
        s = shot('Active Sound', 'bm3'); assert.deepStrictEqual([press(s, 'la_asdOn'), press(s, 'la_asdOff')], ['asd:true', 'asd:false']);
        s = shot('Valet', 'mgf'); assert.deepStrictEqual([press(s, 'la_valetOn'), press(s, 'la_valetOff')], ['valet:true', 'valet:false']);
        s = shot('Exhaust Flap', 'bm3'); assert.deepStrictEqual(['la_OEM', 'la_OPEN', 'la_CLOSED', 'la_DRIVE'].map((k) => press(s, k)), ['oem', 'open', 'close', 'drive']);
    });
    await t('while a command is out nothing else can be pressed, and its row is the one lit', () => {
        const busy = (u, want) => ({ tune: Object.assign({}, TUNE[u], { busy: true, want }) });
        assert.deepStrictEqual(shot('Engine Map', 'bm3', busy('bm3', { map: 4 })).keys, ['la_names']);
        const c = UI.choices(Object.assign({ page: 'Engine Map' }, busy('bm3', { map: 4 }))); assert.deepStrictEqual([c.sel, c.send], [3, 3]);
        assert.deepStrictEqual(shot('Max Cooling', 'mhd', busy('mhd', { cooling: 'ON' })).keys, []);
        const v = UI.choices(Object.assign({ page: 'Valet' }, busy('mgf', { valet: false }))); assert.deepStrictEqual([v.sel, v.send], [1, 1]);
    });
    await t('not known: no row is lit', () => { ['Engine Map', 'Max Cooling', 'Valet', 'Active Sound'].forEach((page) => assert.strictEqual(UI.choices({ page, tune: { tuner: 'mgf', maps: 5 } }).sel, null, page)); });
    await t('the DME\'s answer is on the page, and a refusal', () => {
        assert.ok(/Map 2 · read from the DME/.test(shot('Engine Map', 'bm3').texts));
        assert.ok(/Map 1 · accepted by the DME/.test(shot('Engine Map', 'mhd').texts));
        assert.ok(/Not available on this car/.test(shot('Engine Map', 'bm3', { tune: Object.assign({}, TUNE.bm3, { note: 'Not available on this car', noteType: 'warn' }) }).texts));
        assert.ok(/The engine light may flash/.test(shot('Engine Map', 'mhd').texts));
        assert.ok(/Flap open · read from the DME/.test(shot('Exhaust Flap', 'bm3', { requested: 'OPEN', confirmed: 'OPEN' }).texts));
        assert.ok(!/Flap open ·/.test(shot('Exhaust Flap', 'bm3', { requested: 'OPEN', confirmed: 'OPEN', simulated: true }).texts));
    });
    await t('xDrive live: the highest, and its reset', () => {
        const s = shot('xDrive live', 'bm3', { xdrive, xlive: { gLat: 0.1, gLong: 0.1, max: { lat: 0.92, acc: 0.41, brake: 1.03, slip: 9.6 } } });
        assert.deepStrictEqual(s.keys, ['la_peaks']); s.targets.la_peaks.run(); assert.deepStrictEqual(s.ran, ['peaks']);
        assert.ok(/0\.92/.test(s.texts) && /0\.41 \/ -1\.03/.test(s.texts) && /9\.6 %/.test(s.texts), s.texts);
    });
    await t('xDrive: on only where the car can, asked twice', () => {
        assert.deepStrictEqual(shot('xDrive', 'bm3', { xdrive }).keys, ['la_xdOff']);
        assert.ok(/ignition cycle/.test(shot('xDrive', 'bm3', { xdrive: Object.assign({}, xdrive, { mode: 'RWD' }) }).texts));
        const s = shot('xDrive', 'bm3', { xdrive: Object.assign({}, xdrive, { mode: 'RWD', onAvailable: true, confirmWhat: 'on' }) });
        assert.deepStrictEqual(s.keys, ['la_xdOn', 'la_xdOff']); assert.ok(/Press again/.test(s.texts));
        assert.deepStrictEqual(shot('xDrive', 'bm3', { xdrive: Object.assign({}, xdrive, { busy: true }) }).keys, []);
    });
    await t('no vehicle assets: procedural stage and glow only', () => {
        assert.ok(!fs.existsSync(path.join(APP, 'car.pics')));
        assert.deepStrictEqual(Object.keys(PICS).sort(), ['glow', 'stage']);
        const bg = PICS.stage(), glow = PICS.glow('#ff383a');
        assert.ok(bg.w > 0 && bg.h > 0 && glow.w > 0 && glow.h > 0);
    });

    await t('motion: the blade slides to the new row and stops; a new page starts still', () => {
        const m = new Motion(), v = (map, page) => ({ page: page || 'Engine Map', tune: { tuner: 'bm3', maps: 4, map } });
        let r = m.step(v(1), 1000, 0, true); assert.deepStrictEqual([r.fx.pos, r.fx.show, r.soon], [0, 1, false]);
        r = m.step(v(4), 1032, 0, true); assert.ok(r.fx.pos > 0 && r.fx.pos < 3 && r.soon && r.fx.sweep >= 0);
        let last = r.fx.pos; for (let i = 1064; i < 3000; i += 32) { r = m.step(v(4), i, 0, true); assert.ok(r.fx.pos >= last); last = r.fx.pos; }
        assert.deepStrictEqual([r.fx.pos, r.fx.sweep, r.fx.lamp, r.soon], [3, 0, 0, false]);
        r = m.step(v(2), 3100, 0, false); assert.deepStrictEqual([r.fx.pos, r.soon, r.fx.lamp], [1, false, 0], 'animations off');
        r = m.step(v(2, 'Exhaust Flap'), 3132, 1, true); r = m.step(v(2, 'Exhaust Flap'), 3532, 1, true); assert.ok(r.fx.angle > 0.2 && r.fx.angle < 0.8 && r.soon); r = m.step(v(2, 'Exhaust Flap'), 4200, 1, true); assert.strictEqual(r.fx.angle, 1);
    });
    await t('motion: the flames on Burbles rest after a while, and play again with another choice', () => {
        const m = new Motion(), v = (slot) => ({ page: 'Burbles', tune: { tuner: 'mgf', maps: 5, slot } });
        let r; for (let i = 1000; i <= 1000 + BURN_MS - 100; i += 100) r = m.step(v(3), i, 0, true);
        assert.ok(r.soon && r.fx.burning);
        r = m.step(v(3), 1100 + BURN_MS, 0, true); assert.deepStrictEqual([r.soon, r.fx.burning], [false, false]);
        for (let i = 1200; i < 4000; i += 100) r = m.step(v(4), i + BURN_MS, 0, true); assert.ok(r.soon && r.fx.burning);
        assert.strictEqual(new Motion().step(v(0), 1000, 0, true).fx.burning, false, 'slot 0: none');
    });
    await t('motion: the first map read at start is no change', () => { const m = new Motion(), v = (map) => ({ page: 'Engine Map', tune: { tuner: 'bm3', maps: 4, map } }); m.step(v(null), 1, 0, true); const r = m.step(v(2), 40, 0, true); assert.strictEqual(r.fx.lamp, 0); assert.strictEqual(m.step(v(2), 500, 0, true).fx.lamp, 0); });

    await t('names: typed per tuner, capital first, no longer than ' + MAX + ', shown on the rows', () => {
        const x = names(); x.open('bm3', 'map', 4, 1);
        'stage 2'.split('').forEach((k) => x.key(k)); x.pick(2); x.key('9'); x.key('8'); x.key('5'); x.key('del'); x.done();
        assert.deepStrictEqual(x.o.mapNames, { bm3: { map: ['Stage 2', '', '98', ''] } }); assert.strictEqual(x.view(), null);
        x.open('mgf', 'burb', 6, 0); x.key('shift'); x.key('a'); for (let i = 0; i < 30; i++) x.key('b'); x.done();
        assert.strictEqual(x.o.mapNames.mgf.burb[0].length, MAX); assert.deepStrictEqual(x.list('bm3').map.slice(0, 1), ['Stage 2']);
        const s = shot('Engine Map', 'bm3', { nameList: x.list('bm3') }); assert.ok(/Stage 2/.test(s.texts) && /Map 2/.test(s.texts));
        x.open('bm3', 'map', 4, 1); const e = shot('Engine Map', 'bm3', { names: x.view() }); ['q', '0', ' ', 'del', 'shift', '%'].forEach((k) => assert.ok(e.targets['la_key_' + k], k));
        assert.deepStrictEqual(new Names({ get: () => ({ bm3: { map: 'x' } }), set() {} }).list('bm3'), { map: [], burb: [] });
    });

    console.log('Engine Config pages: ' + (bad ? bad + ' of ' + n + ' FAILED' : 'all ' + n + ' passed'));
    process.exit(bad ? 1 : 0);
})();
