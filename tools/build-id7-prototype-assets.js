'use strict';
/**
 * Stage offline ID7 UI assets with the canonical DBPerformance launcher logo.
 * SOURCE ASSETS ONLY: no OAP runtime, BMW SDK, package manifest or installable bundle.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ROOT = path.resolve(__dirname, '..');
const APPS = Object.freeze(['dbp_seats', 'dbp_drive_recorder']);
function stage(destination) {
  if (!destination || !path.isAbsolute(destination)) throw new TypeError('Absolute destination required');
  const root = path.resolve(destination);
  if (root === ROOT || ROOT.startsWith(root + path.sep) || root.startsWith(ROOT + path.sep))
    throw new Error('Destination must be outside repository');
  const sharedRenderer = path.join(ROOT, 'apps/dbp_mhd_plus/package/renderer');
  const requiredRuntime = ['screenapp.js', 'gpu.js', 'controller.js', 'kit', 'public',
    'widgets.js', 'tele-widgets.js', 'tele-clipgrid.js', 'tele-comfort.js', 'store-widgets.js'];
  for (const entry of requiredRuntime) {
    if (!fs.existsSync(path.join(sharedRenderer, entry))) throw new Error('Missing renderer runtime: ' + entry);
  }
  const referenceRhmi = JSON.parse(fs.readFileSync(path.join(ROOT,
    'apps/dbp_mhd_plus/package/rhmiData/uiDescriptions/ID7/uiDescription.json'), 'utf8'));
  const referenceLogical = referenceRhmi.containers['1000'];
  const referenceState = referenceRhmi.containers['3000'];
  const logo = fs.readFileSync(path.join(ROOT, 'design/assets/dbperformance-logo.png'));
  const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
  for (const app of APPS) {
    const source = path.join(ROOT, 'apps', app);
    const renderer = JSON.parse(fs.readFileSync(path.join(source, 'renderer/screens.json'), 'utf8'));
    const rhmi = JSON.parse(fs.readFileSync(path.join(source, 'rhmiData/uiDescriptions/ID7/uiDescription.json'), 'utf8'));
    const screens = renderer.screens.map(s => s.name);
    const states = Object.values(rhmi.containers).filter(c => c.type === 'state').map(c => c.name);
    if (JSON.stringify(screens) !== JSON.stringify(states)) throw new Error('ID7 state mismatch: ' + app);
    if (rhmi.schemaVersion !== referenceRhmi.schemaVersion ||
        JSON.stringify(rhmi.containers['1000']) !== JSON.stringify(referenceLogical))
      throw new Error('ID7 logical host contract differs from MHD+: ' + app);
    const prototypeState = rhmi.containers['3000'];
    if (!prototypeState || prototypeState.type !== referenceState.type ||
        JSON.stringify(prototypeState.components) !== JSON.stringify(referenceState.components))
      throw new Error('ID7 RHMI title/state contract differs from MHD+: ' + app);
    if (renderer.screens.some(s => s.components.some(c =>
      c.opts && (c.opts.onTap || c.opts.action || c.opts.command))))
      throw new Error('Unexpected interactive vehicle action in read-only prototype: ' + app);
    const target = path.join(root, app);
    fs.mkdirSync(path.join(target, 'renderer'), {recursive:true});
    fs.mkdirSync(path.join(target, 'src'), {recursive:true});
    fs.mkdirSync(path.join(target, 'rhmiData/uiDescriptions/ID7'), {recursive:true});
    // Copy the same renderer runtime used by MHD+; prototype-specific screens replace its design.
    // This is staging only; renderer lifecycle/compatibility on BMW hardware remains unverified.
    for (const entry of requiredRuntime) {
      fs.cpSync(path.join(sharedRenderer, entry), path.join(target, 'renderer', entry), {recursive:true});
    }
    fs.copyFileSync(path.join(source, 'renderer/screens.json'), path.join(target, 'renderer/screens.json'));
    fs.copyFileSync(path.join(source, 'rhmiData/uiDescriptions/ID7/uiDescription.json'), path.join(target, 'rhmiData/uiDescriptions/ID7/uiDescription.json'));
    for (const entry of ['live-session.js', 'screen-binding.js', 'rhmi-host.js',
      app === 'dbp_seats' ? 'seat-model.js' : 'recorder-model.js']) {
      fs.copyFileSync(path.join(source, 'src', entry), path.join(target, 'src', entry));
    }
    fs.copyFileSync(path.join(ROOT, 'tools/id7-prototype-runtime.js'), path.join(target, 'src', 'prototype-runtime.js'));
    fs.copyFileSync(path.join(ROOT, 'apps/dbp_mhd_plus/package/src/online-host.js'), path.join(target, 'src', 'online-host.js'));
    fs.writeFileSync(path.join(target, 'src', 'main.js'), [
      "'use strict';",
      "// Source-only startup: no vehicle transport, no vehicle commands.",
      "const path = require('path');",
      "const {createHost} = require('./online-host');",
      "const {createPrototypeRuntime} = require('./prototype-runtime');",
      "const {RenderClient} = require('../renderer/kit/renderd');",
      "const {ScreenApp} = require('../renderer/screenapp');",
      "const {attachHost} = require('./rhmi-host');",
      "createPrototypeRuntime({appId: " + JSON.stringify(app) + ", packageRoot: path.resolve(__dirname, '..'),",
      "  createHost, RenderClient, ScreenApp, attachHost});",
      ""
    ].join('\n'));
    fs.writeFileSync(path.join(target, 'icon.png'), logo);
    if (digest(fs.readFileSync(path.join(target, 'icon.png'))) !== digest(logo)) throw new Error('Logo mismatch');
    fs.writeFileSync(path.join(target, 'SOURCE_ONLY.json'), JSON.stringify({
      app, hmi:'ID7', screens, canonicalLogoSha256:digest(logo),
      installable:false, rendererRuntimeStaged:true, readOnlyAdapterStaged:true,
      rhmiStructureMatchesMhdReference:true,
      missing:['BMW OAP SDK donor','deployable OAP package manifest and runner','vehicle transport validation','hardware testing']
    }, null, 2) + '\n');
  }
}
if (require.main === module) stage(path.resolve(process.argv[2] || '/tmp/dbp-id7-source-assets'));
module.exports = {stage, APPS};
