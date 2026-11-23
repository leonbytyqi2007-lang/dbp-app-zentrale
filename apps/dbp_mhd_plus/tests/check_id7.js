// Source-only structure and no-implicit-action checks. No BMW SDK/hardware required.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname,'..');
const get = p => JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const states=['mapswitch','connect','xhp'];
const screens=get('package/renderer/screens.json').screens;
assert.deepStrictEqual(screens.map(s=>s.name),states);
assert.strictEqual(screens.filter(s=>s.entry).length,1);
const rhmi=get('package/rhmiData/uiDescriptions/ID7/uiDescription.json');
assert.deepStrictEqual(Object.values(rhmi.containers).filter(c=>c.type==='state').map(c=>c.name),states);
const main=fs.readFileSync(path.join(root,'package/src/main.js'),'utf8');
assert(main.includes("const STATES = ['mapswitch', 'connect', 'xhp']"));
assert(main.includes("i >= 0 && i < 4 ? setMap('map', i + 1) : Promise.resolve()"), 'invalid map index must not dispatch diagnostic writes');
assert(main.includes("i === 0 || i === 1) ? setCooling('cool', i === 0) : Promise.resolve()"), 'invalid cooling index must not dispatch diagnostic writes');
assert(main.includes("fn && Number.isInteger(sel) && sel >= 0"), 'only integer UI selections are accepted');
assert(main.includes("i >= 0 && i < FLAPS.length ? setFlap('flap', FLAPS[i]) : Promise.resolve()"), 'invalid flap index must not dispatch diagnostic writes');
assert(main.includes('bridgeStatus.connectionStage(currentBridge)'), 'connect UI must derive the fresh bridge readiness stage');
assert(main.includes('const currentBridge = bridgeFresh ? bridge : { installed: false }'), 'stale or failed Noah bridge state must not show as active');
assert(main.includes('Diagnose-Client verbunden; MHD-Zugehörigkeit nicht bestätigt'), 'BM3 client must not be labeled MHD connected');
assert(main.includes('BRIDGE_NOT_READY') && main.includes('AWAITING_DIAGNOSTIC_CLIENT'), 'connect UI must distinguish unavailable and waiting states');
assert(main.includes("require('./bridge-status.js')"));
assert(!main.includes('dbpNav0: (i) => setMap'));
for(const [i,s] of screens.entries()){
  const nav=s.components.find(c=>c.name==='dbpNav'+i);
  assert(nav && nav.gpu==='teleShell');
  assert.strictEqual(nav.opts.sel,i);
  assert.strictEqual(nav.opts.tabs.split(',').length,3);
}
for(const name of ['mapSeg','flapSeg','coolSeg']) assert(screens[0].components.some(c=>c.name===name));
assert(screens.find(s=>s.name==='connect').components.filter(c=>c.gpu==='teleSeg').every(c=>c.name==='flashStepSeg'), 'only informational segment navigation is allowed on flashing page');
const live=screens.find(s=>s.name==='mapswitch');
const connect=screens.find(s=>s.name==='connect');
for(const name of ['mapValue','mapSub','mapSeg','flapValue','flapSub','flapSeg','coolValue','coolSub','coolSeg']){
  assert(live.components.some(c=>c.name===name), 'missing live adjustment component: '+name);
  assert(!connect.components.some(c=>c.name===name), 'vehicle command control must not appear on MHD Connect: '+name);
}
for(const screen of screens){
  const nav=screen.components.find(c=>c.name==='dbpNav'+states.indexOf(screen.name));
  assert.strictEqual(nav.opts.tabs,'Live-Anpassungen, MHD Flashing, xHP Flashing','three-page navigation labels');
}
const xhp=screens.find(s=>s.name==='xhp');
assert.strictEqual(xhp.title,'xHP Flashing');
assert(xhp.components.some(c=>c.name==='xhpFlashSafety' && c.opts.text.includes('GESPERRT')));
assert(!xhp.components.some(c=>c.name==='mapSeg'||c.name==='flapSeg'||c.name==='coolSeg'));
assert(xhp.components.some(c=>c.name==='xhpFlashStepSeg' && c.opts.disabled===false));
assert(main.includes("screens.st.name === 'connect' || screens.st.name === 'xhp'"), 'flash pages must not trigger DME polling');
assert(main.includes("FLASHEN DEAKTIVIERT"), 'bridge page must not imply ECU flashing is supported');

// Source-level safety regression checks. Hardware behaviour still requires vehicle testing.
assert(main.includes('const dmeFresh = () => dmeOk === true'), 'writes must require confirmed fresh DME status');
assert(main.includes('if (!dmeFresh())'), 'diagnostic writes must be blocked on stale DME status');
assert(main.includes('const waitingForDme = !dmeFresh()'), 'UI must disable commands without fresh status');
assert(main.includes("text: 'DME-Status fehlt oder veraltet · aktive Map nicht bestätigt'"), 'unknown map state must be visible');
assert(main.includes('return r.pct !== undefined'), 'negative flap replies must not count as DME health');
assert(main.includes('if (r.pct === undefined) flapPct = null'), 'invalid flap values must be cleared');
assert(main.includes('t.map = null;\n        throw e;'), 'failed map requests must clear uncertain map');
assert(main.includes('data.every((b, i) => u[i + 1] === b)'), 'map write needs matching positive acknowledgement');
assert(main.includes('if (!Number.isInteger(n) || n < 1 || n > t.slots)'), 'reject unsupported map numbers');
assert(main.includes('if (on && !rpmKnown())'), 'max cooling must require fresh RPM');
assert(main.includes('if (on && engineStopped())'), 'max cooling must reject stopped engine');

const manifest=get('mgu-app.json');
manifest.modules.forEach(f=>assert(fs.existsSync(path.join(root,manifest.tree,f)),f));
console.log('PASS: three ID7 host/screens, navigation, source modules and bridge safety labels');


// DBPerformance M-colour layout contract: keep all three reused controls visible,
// preserve their labels, and do not imply a verified MHD transport on the second page.
for (const [name, label, accent] of [
  ['mapHair', 'MAP-WECHSEL', '#69C9F0'],
  ['flapHair', 'KLAPPENSTEUERUNG', '#253B8E'],
  ['coolHair', 'MAXIMALE KÜHLUNG', '#E33136'],
]) {
  const line = live.components.find(c => c.name === name);
  assert(line && line.opts.color === accent, name + ' must retain DBPerformance M accent');
  assert(live.components.some(c => c.opts && c.opts.text === label), label + ' missing');
}
assert(connect.components.some(c => c.opts && c.opts.text === 'MHD-VERBINDUNG'));
assert(connect.components.some(c => c.opts && c.opts.text === 'STEUERGERÄT-FLASHEN'));
assert(!connect.components.some(c => c.opts && c.opts.text === 'MHD CONNECTED'),
  'do not show an unverified MHD connection as connected');


// Cross-app launcher branding: Ambient Light's packaged icon must remain the
// exact canonical DBPerformance logo. This checks bytes, not just a README claim.
const crypto = require('crypto');
const repoRoot = path.resolve(root, '../..');
const canonicalLogo = fs.readFileSync(path.join(repoRoot, 'design/assets/dbperformance-logo.png'));
const ambientLauncher = fs.readFileSync(path.join(repoRoot, 'apps/dbp_ambient/package/icon.png'));
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
assert.strictEqual(sha256(ambientLauncher), sha256(canonicalLogo),
  'Ambient Light launcher icon must match the canonical DBPerformance logo');
const ambientPackage = JSON.parse(fs.readFileSync(
  path.join(repoRoot, 'apps/dbp_ambient/package/package.json'), 'utf8'));
assert(ambientPackage.files.includes('icon.png'),
  'Ambient Light must include its branded launcher icon in the packaged files');


// Guard the actual packaged MHD+ launcher logo as well as Ambient Light's icon.
const mhdLauncher = fs.readFileSync(path.join(root, 'package/icon.png'));
assert.strictEqual(sha256(mhdLauncher), sha256(canonicalLogo),
  'MHD+ launcher icon must match the canonical DBPerformance logo');
const mhdPackage = get('package/package.json');
assert(mhdPackage.files.includes('icon.png'),
  'MHD+ must ship the branded launcher icon');
assert(mhdPackage.store.description.includes('ECU flashing disabled'),
  'packaged store metadata must not claim MHD flashing works');

// Flashing UI is a non-operational workflow until an authorized MHD transport exists.
assert.strictEqual(connect.title, 'MHD Flashing');
for (const name of ['flashHeading','flashStepSeg','flashSafety','flashHint'])
  assert(connect.components.some(c => c.name === name), 'missing flashing workflow: '+name);
assert(connect.components.some(c => c.name === 'flashSafety' && c.opts.text.includes('GESPERRT')));
assert(!connect.components.some(c => c.name.startsWith('flash') && c.onTap), 'no flash actions without transport');

const stepNav = connect.components.find(c => c.name === 'flashStepSeg');
assert(stepNav && stepNav.gpu === 'teleSeg' && !stepNav.opts.disabled);
assert.strictEqual(stepNav.opts.items.split(',').length, 4);
assert(main.includes("if (name === 'flashStepSeg')"), 'flash information navigation must be wired');
assert(main.includes('information tabs cannot dispatch diagnostic writes'), 'information tabs must not dispatch ECU writes');
