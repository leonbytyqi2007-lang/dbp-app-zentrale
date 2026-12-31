'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const root = path.resolve(__dirname, '../../apps');
const app = path.join(root, 'live_adjustments');
const real = Module._load;
Module._load = function(name, parent, isMain) {
    if (parent && parent.filename.startsWith(app)) {
        if (name === './pics') return { glow() {}, stage() {} };
        if (name === './kit/i18n') return { t: (s) => s };
    }
    return real.apply(this, arguments);
};
const UI = require(path.join(app, 'ui.js'));
Module._load = real;
const targets = [], drawn = [];
const no = () => {};
const cv = {
    w: 1600, h: 520, clear: no, fillRect: no, roundRect: no, gradientRect: no,
    line: no, polyline: no, circle: no, arc: no, textWidth: (s,z) => String(s).length * z / 2,
    text(s,x,y,z) { drawn.push(String(s)); assert(x >= 0 && x <= 1600 && y >= 0 && y <= 520); return String(s).length*z/2; },
    target(x,y,w,h,fn,key) { targets.push(key); assert(x >= 0 && y >= 0 && x+w <= 1600 && y+h <= 520, key); }
};
const G = { frame: no, glyph: no };
const actions = { map: () => no, slot: () => no, names: no, oem: no, open: no, close: no, drive: no,
                  cooling: () => no, asd: () => no, valet: () => no, aggDown: no, aggUp: no, burblesOff: no, burblesApply: no, aggSet: () => no };
const draw = (page, tuner, extra) => {
    targets.length = 0; drawn.length = 0;
    UI.draw(cv, G, { bg: '#07090d' }, Object.assign({ page, pages: [page], tune: { tuner, maps: 4, map: 1, targetAgg: 1.5 },
      requested: 'OEM', confirmed: 'UNKNOWN', temps: { coolant: 90, oil: 100 } }, extra || {}), actions);
};
draw('Engine Map', 'off'); assert(!targets.some(k=>/^la_map/.test(k)));
draw('Engine Map', 'mhd'); assert(targets.includes('la_map0') && targets.includes('la_map3'));
draw('Exhaust Flap', 'off'); assert(targets.includes('la_OPEN') && targets.includes('la_CLOSED') && targets.includes('la_OEM'));
draw('Max Cooling', 'mhd'); assert(drawn.includes('90°C') && drawn.includes('100°C'));
draw('Burbles', 'bm3'); assert(targets.includes('la_burb2'));
draw('Burbles', 'mgf'); assert(targets.includes('la_slot0'));
draw('Active Sound', 'bm3'); assert(targets.includes('la_asdOn'));
draw('Valet', 'mgf'); assert(targets.includes('la_valetOn'));
for (const id of ['live_adjustments','dbp_xdrive_control']) {
    const dir = path.join(root, id);
    assert(!fs.existsSync(path.join(dir,'car.pics')), id + ': vehicle asset remains');
    const look = fs.readFileSync(path.join(dir,'look.js'),'utf8');
    const ui = fs.readFileSync(path.join(dir,'ui.js'),'utf8');
    assert(!/PICS\.(car|get|points|shine)\b/.test(look));
    assert(!/L\.(car|lamps|sweep|valves|flames|drive)\(/.test(ui));
}
console.log('Vehicle-free layout: Mapswitch, flap, cooling, burbles, ASD, valet and asset checks passed.');
