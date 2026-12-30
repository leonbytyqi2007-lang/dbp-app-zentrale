'use strict';
// BMW DSC/LMV read-only evidence, based on cauliflowermossgrape/idrive7-apps,
// live_adjustments/xdrive.js (MIT; attribution in NOTICE).
const DSC = 0x29, LMV = 0x19, INDEX = 0xF150, TORQUE = 0xDB32;
const MAX_AGE = 12000;
const hex = (v) => v.toString(16).toUpperCase().padStart(2, '0');
function payload(reply, did) {
    if (!reply || !Array.from(reply).every(v => Number.isInteger(v) && v >= 0 && v <= 255)) return null;
    if (reply.length < 3 || reply[0] !== 0x62 || reply[1] !== (did >> 8) || reply[2] !== (did & 255)) return null;
    return Array.from(reply).slice(3);
}
function index(reply) {
    const p = payload(reply, INDEX);
    return p && p.length === 3 ? p.map(hex).join('') : null;
}
function torque(reply) {
    const p = payload(reply, TORQUE);
    if (!p || p.length !== 8) return null;
    const signed = i => ((p[i] << 8 | p[i + 1]) << 16 >> 16) / 4;
    const q = p[6] << 8 | p[7];
    // Report only qualifiers observed in the upstream documentation.
    // Zero torque is NOT evidence of rear-wheel drive.
    const mode = q === 0x20 || q === 0x21 ? '4WD' : q === 0xE8 ? '2WD' : 'UNKNOWN';
    return {actual:signed(0), requested:signed(4), qualifier:hex(p[6]) + hex(p[7]), mode};
}
function snapshot(s, now) {
    const fresh = Number.isFinite(s.at) && now >= s.at && now - s.at <= MAX_AGE;
    const observed = fresh && s.torque ? s.torque : null;
    const reference = s.dsc === '0F2850' && s.lmv === '0F29E0';
    return {dsc:s.dsc || null,lmv:s.lmv || null,observed,
        mode:observed ? observed.mode : 'UNKNOWN', reference,
        switchEnabled:false, switchReason:'Fahrzeugfreigabe und sicherer Umschaltpfad fehlen'};
}
function createMonitor(link, now) {
    let state = {}, generation = 0, running = false;
    function clear() {generation++; state = {}; if (link.cancel) link.cancel();}
    async function scan(active) {
        if (running || !active() || !link.available || link.parked) return;
        running = true;
        const g = generation;
        const canRead = () => g === generation && active() && link.available && !link.parked;
        try {
            const next = {};
            if (!canRead()) return;
            next.dsc = index(await link.read(DSC, INDEX, 1500));
            if (!canRead()) return;
            next.lmv = index(await link.read(LMV, INDEX, 1500));
            if (!canRead()) return;
            next.torque = torque(await link.read(LMV, TORQUE, 1500));
            if (!canRead()) return;
            next.at = now(); state = next;
        } catch (e) {if (g === generation) state = {};}
        finally {running = false;}
    }
    return {scan,clear,view:()=>snapshot(state,now()),busy:()=>running};
}
module.exports = {payload,index,torque,snapshot,createMonitor,DSC,LMV,INDEX,TORQUE,MAX_AGE};
