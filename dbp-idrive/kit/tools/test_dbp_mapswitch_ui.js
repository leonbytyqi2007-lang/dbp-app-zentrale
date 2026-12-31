'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const app = path.join(__dirname, '../../apps/live_adjustments');
const calls = [];
const labels = [];
const fakeLook = {
  W: 1560, H: 540, WHITE: '#fff', ORANGE: '#fa0', DIM: '#aaa',
  stage() {}, car() {}, tile() {}, text(cv, value) { labels.push(value); },
  fill(template, values) { return template.replace('{n}', String(values.n)); },
};
const moduleRef = { exports: {} };
vm.runInNewContext(fs.readFileSync(path.join(app, 'ui.js'), 'utf8'), {
  module: moduleRef,
  require(id) {
    if (id === './look') return fakeLook;
    if (id === './kit/i18n') return { t: (value) => value };
    throw Error('Unexpected module: ' + id);
  }
});
const ui = moduleRef.exports;
const act = { map: (n) => () => calls.push(n) };
assert.strictEqual(ui.choices({ page: 'Engine Map', tune: { tuner: 'off' } }, act), null);
assert.strictEqual(ui.choices({ page: 'Engine Map', tune: { tuner: 'invalid' } }, act), null);
ui.draw({}, { frame() {} }, {}, { page: 'Engine Map', pages: ['Engine Map'], tune: { tuner: 'off' } }, act);
assert(labels.includes('Tuning-Software nicht ausgewählt'));
assert(labels.includes('Keine Steuerbefehle aktiv.'));
assert.deepStrictEqual(calls, []);
const mhd = ui.choices({ page: 'Engine Map', tune: { tuner: 'mhd', maps: 4 } }, act);
assert.strictEqual(mhd.items.length, 4);
mhd.items[1].run();
assert.deepStrictEqual(calls, [2]); // mocked callback only
const source = fs.readFileSync(path.join(app, 'main.js'), 'utf8');
const match = source.match(/function pagesFor\(f\) \{[\s\S]*?\n\}/);
assert(match);
const tabs = vm.runInNewContext(match[0] + '\n pagesFor({ map: false });');
assert(tabs.includes('Engine Map'));
assert(tabs.includes('Exhaust Flap'));
console.log('PASS: Mapswitch visible while off, no enabled map actions until a supported tuner is selected.');
