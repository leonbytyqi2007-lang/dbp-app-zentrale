'use strict';
/**
 * Dependency-injected source-only startup for Seats / Drive Recorder.
 * This is NOT a deployable OAP runner: the caller must provide an authorized
 * BMW SDK host and renderer client, and verified packet transport.
 */
const fs = require('node:fs');
const path = require('node:path');
const APPS = Object.freeze({
  dbp_seats: {state:'seats'},
  dbp_drive_recorder: {state:'recorder'}
});
function createPrototypeRuntime({appId, packageRoot, createHost, RenderClient, ScreenApp, attachHost, onAdapter, log}) {
  const config = APPS[appId];
  if (!config) throw new Error('Unknown prototype');
  if (typeof createHost !== 'function' || typeof RenderClient !== 'function' ||
      typeof ScreenApp !== 'function' || typeof attachHost !== 'function')
    throw new TypeError('Authorized host, renderer and adapter required');
  const root = path.resolve(packageRoot);
  const design = JSON.parse(fs.readFileSync(path.join(root, 'renderer/screens.json'), 'utf8'));
  if (design.screens.length !== 1 || design.screens[0].name !== config.state)
    throw new Error('Unexpected prototype screen');
  let screen = null, adapter = null, gpu = null;
  return createHost({
    states:[config.state],
    log,
    onReady(rhmi, hosts) {
      if (!hosts || !hosts[config.state]) throw new Error('Missing RHMI state');
      gpu = new RenderClient(appId, {info:log || (()=>{}), warn:log || (()=>{}), error:log || (()=>{})});
      screen = new ScreenApp(gpu, design, {view:'id7',log:{info:log || (()=>{})}});
      adapter = attachHost(screen, rhmi, hosts[config.state]);
      // The transport owner can connect only after verified vehicle capability discovery.
      // Never automatically mark data connected merely because the HMI started.
      if (onAdapter) {
        if (typeof onAdapter !== 'function') throw new TypeError('onAdapter callback required');
        onAdapter(adapter);
      }
      screen.on('closed', why => {
        if (why !== 'hmi') Promise.resolve().then(() => rhmi.closeState(config.state)).catch(e => {
          if (log) log('RHMI close failed: ' + String(e));
        });
      });
      gpu.connect();
    },
    onHidden() { if (adapter) adapter.disconnect(); },
    onShutdown() {
      if (adapter) adapter.disconnect();
      if (screen && typeof screen.close === 'function') screen.close();
      if (gpu && typeof gpu.disconnect === 'function') gpu.disconnect();
    }
  });
}
module.exports = {createPrototypeRuntime,APPS};
