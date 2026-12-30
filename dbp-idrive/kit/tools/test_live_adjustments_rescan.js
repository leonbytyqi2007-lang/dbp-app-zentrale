'use strict';
/* apps/live_adjustments/rescan.js (#147): the engine unit asleep at start-up is looked for again once the
 * ignition is on, not only when a setting changes; nothing while the ignition is off, in demo, or once found. */
const assert = require('assert');
const path = require('path');
const { rescan, SLOW_MS, TRIES } = require(path.join(__dirname, '..', '..', 'apps', 'live_adjustments', 'rescan.js'));

let n = 0;
const ok = (c, m) => { assert(c, m); n++; console.log('ok   ' + m); };
(async () => {
    let clock = 0;
    const said = [];
    const car = { v: { condition: 5, rpm: 0, demo: false }, data() { return Object.assign({}, this.v); } };
    let dmePresent = false, dmeRefreshes = 0;
    const controller = { link: { available: true }, refresh() { dmeRefreshes++; if (car.v.condition >= 7) dmePresent = true; return Promise.resolve(); } };
    const tick = rescan({ car, dmeLost: () => !dmePresent, controller, log: { info: (m) => said.push(m), error() {} }, now: () => clock });

    await tick(); await tick();
    ok(dmeRefreshes === 0, 'ignition off: nothing is asked');
    car.v.demo = true; car.v.condition = 10;
    await tick();
    ok(dmeRefreshes === 0, 'demo data: nothing is asked');
    car.v.demo = false;
    await tick();
    ok(dmeRefreshes === 1 && dmePresent, 'ignition on: the engine unit found');
    ok(said.length === 1 && /the engine unit not found yet/.test(said[0]), 'logged once, what it looks for');
    await tick(); await tick();
    ok(dmeRefreshes === 1, 'found: not asked again');

    // never answers: every tick for TRIES tries, then once a minute, logged only TRIES times
    dmePresent = false; controller.refresh = () => { dmeRefreshes++; return Promise.resolve(); }; dmeRefreshes = 0; said.length = 0;
    for (let i = 0; i < TRIES + 3; i++) { clock += 15000; await tick(); }
    ok(dmeRefreshes === TRIES, 'never answers: ' + TRIES + ' quick tries (' + dmeRefreshes + ')');
    clock += SLOW_MS; await tick();
    ok(dmeRefreshes === TRIES + 1 && said.length === TRIES, 'then once a minute, without more log lines');
    car.v.condition = 5; car.v.rpm = 800; clock += SLOW_MS; await tick();
    ok(dmeRefreshes === TRIES + 2, 'engine running counts as ignition on (a car without the state)');
    console.log('engine config rescan: ' + n + ' checks pass');
})().catch((e) => { console.error(e); process.exit(1); });
