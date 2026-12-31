'use strict';
/**
 * timing.js - DBPerformance: ignition retard per cylinder, ESTIMATED. The engine unit gives each cylinder's
 * ignition angle and only the MEAN retard of knock control (554C). Assuming every cylinder would have the same
 * angle without knock:  retard of cylinder i = mean retard + (average angle - angle of i).
 */
const ANGLES = ['4A49', '4A4A', '4A4C', '4A4D', '4A4E', '4A4F'];
const MEAN = '554C';

/** angles in degrees (one per cylinder), mean retard in degrees -> retard per cylinder (>= 0), or null */
function estimate(angles, mean) {
    if (!angles.length || !angles.every(Number.isFinite) || !Number.isFinite(mean)) return null;
    const avg = angles.reduce((a, b) => a + b, 0) / angles.length, r = Math.abs(mean);
    return angles.map((a) => Math.max(0, r + avg - a));
}

/** App-local peak history; never reuse a sample from before the most recent reset. */
function updateMax(previous, values, sampledAt, resetAt) {
    if (!values || !(sampledAt > resetAt)) return previous;
    const next = previous.slice();
    values.forEach((v, i) => {
        if (Number.isFinite(v) && v >= 0) next[i] = Math.max(next[i] || 0, v);
    });
    return next;
}
module.exports = { ANGLES, MEAN, estimate, updateMax };
