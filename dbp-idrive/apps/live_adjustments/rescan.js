'use strict';
/**
 * rescan.js - Engine Config: the engine unit (flaps armed) not found at start-up is looked for again while the ignition
 * is on. It sleeps with the ignition off, and was otherwise looked for again only when a setting changed (#147).
 * Every EVERY_MS for the first TRIES tries, then every SLOW_MS; reads only (the same identification as at start).
 *
 *   const tick = rescan({ car, dmeLost, controller, log, repaint, now });  setInterval(tick, EVERY_MS)
 */
const EVERY_MS = 15000, SLOW_MS = 60000, TRIES = 4;

function rescan(o) {
    const now = o.now || Date.now;
    let busy = false, tries = 0, last = 0;
    return function tick() {
        const d = o.car.data(), on = d.condition >= 7 || d.rpm > 400;
        const dme = o.dmeLost();
        if (!dme) { tries = 0; return null; }
        if (busy || !on || d.demo || !o.controller.link || !o.controller.link.available) return null;
        if (tries >= TRIES && now() - last < SLOW_MS) return null;
        busy = true; tries++; last = now();
        if (tries <= TRIES) o.log.info('looking again (ignition on): ' + 'the engine unit not found yet');
        return Promise.resolve(o.controller.refresh()).then(() => o.repaint && o.repaint())
            .catch((e) => o.log.error('looking again', e)).then(() => { busy = false; });
    };
}

module.exports = { rescan, EVERY_MS, SLOW_MS, TRIES };
