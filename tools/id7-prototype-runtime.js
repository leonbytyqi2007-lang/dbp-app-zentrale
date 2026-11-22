'use strict';
/**
 * Dependency-injected source-only startup for Seats / Drive Recorder.
 * This is NOT a deployable OAP runner: the caller must provide an authorized
 * BMW SDK host and renderer client, and verified packet transport.
 */
const fs = require('fs');
const path = require('path');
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
  if (typeof packageRoot !== 'string' || !packageRoot) throw new TypeError('Prototype packageRoot required');
  if (onAdapter !== undefined && typeof onAdapter !== 'function') throw new TypeError('onAdapter callback required');
  const root = path.resolve(packageRoot);
  const design = JSON.parse(fs.readFileSync(path.join(root, 'renderer/screens.json'), 'utf8'));
  if (design.screens.length !== 1 || design.screens[0].name !== config.state)
    throw new Error('Unexpected prototype screen');
  let screen = null, adapter = null, gpu = null, stopped = false;
  const disconnect = () => { if (adapter) adapter.disconnect(); };
  const shutdown = () => {
    if (stopped) return;
    stopped = true;
    disconnect();
    if (screen && typeof screen.close === 'function') screen.close();
    if (gpu && typeof gpu.close === 'function') gpu.close();
  };
  return createHost({
    states:[config.state],
    log,
    onReady(rhmi, hosts) {
      if (stopped) return;
      if (screen) throw new Error('ID7 host already initialized');
      if (!hosts || !hosts[config.state]) throw new Error('Missing RHMI state');
      try {
        gpu = new RenderClient(appId, {info:log || (()=>{}), warn:log || (()=>{}), error:log || (()=>{})});
        screen = new ScreenApp(gpu, design, {view:'id7',log:{info:log || (()=>{})}});
        adapter = attachHost(screen, rhmi, hosts[config.state]);
        // A verified transport owner must explicitly connect; HMI readiness is not vehicle readiness.
        if (onAdapter) onAdapter(adapter);
        screen.on('closed', why => {
          if (why !== 'hmi') Promise.resolve().then(() => rhmi.closeState(config.state)).catch(e => {
            if (log) log('RHMI close failed: ' + String(e));
          });
        });
        gpu.connect();
      } catch (error) {
        // Failed initialization must not leave renderd sockets or stale vehicle values behind.
        try { shutdown(); } catch (cleanupError) {
          if (log) log('ID7 cleanup failed: ' + String(cleanupError));
        }
        throw error;
      }
    },
    onHidden: disconnect,
    onShutdown: shutdown
  });
}
module.exports = {createPrototypeRuntime,APPS};
