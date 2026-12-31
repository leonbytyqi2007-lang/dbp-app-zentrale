'use strict';
// Procedural background and glow only. No vehicle model, photograph or asset is loaded.
const { makePicture } = require('./kit/record');
const { rgba } = require('./kit/canvas');
const made = new Map();

/** a round light of a colour, soft to its edge, that only adds */
function glow(colour) {
    const key = 'glow:' + colour;
    let p = made.get(key);
    if (!p) {
        const N = 64, c = rgba(colour);
        p = makePicture(N, N, () => {
            const d = new Uint8Array(N * N * 4);
            for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
                const e = (Math.pow(i + 0.5 - N / 2, 2) + Math.pow(j + 0.5 - N / 2, 2)) / (N * N / 4), f = e < 1 ? (1 - e) * (1 - e) : 0;
                d[o] = c[0] * f; d[o + 1] = c[1] * f; d[o + 2] = c[2] * f;
            }
            return d;
        });
        made.set(key, p);
    }
    return p;
}

/** the room: a soft light behind the car and one on the floor, with a grain so the dark has no steps; solid */
function stage() {
    let p = made.get('stage');
    if (!p) {
        const W = 800, H = 260;
        p = makePicture(W, H, () => {
            const d = new Uint8Array(W * H * 4);
            let s = 7;
            for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) {
                s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
                const n = s / 0x7fffffff, x = i * 2, y = j * 2, a = (x - 1100) / 560, b = (y - 215) / 250, u = (x - 1100) / 620, v = (y - 420) / 75;
                const m = Math.exp(-(a * a + b * b) * 1.5) * (y < 330 ? 1 : Math.max(0, 1 - (y - 330) / 70)), q = Math.min(1, Math.max(0, (y - 330) / 40)), f = Math.exp(-(u * u + v * v) * 1.4) * q * q * (3 - 2 * q);
                d[o] = 7 + m * 26 + f * 24 + n; d[o + 1] = 9 + m * 34 + f * 28 + n; d[o + 2] = 13 + m * 46 + f * 35 + n; d[o + 3] = 255;
            }
            return d;
        });
        made.set('stage', p);
    }
    return p;
}

module.exports = { glow, stage };
