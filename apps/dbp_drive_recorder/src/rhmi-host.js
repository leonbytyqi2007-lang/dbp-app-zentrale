'use strict';
/**
 * ID7 renderer/RHMI host boundary, not a standalone installable BMW app.
 * Caller supplies the host state and a verified data transport.
 */
const {createRecorderSession} = require('./live-session');
const {applyScreen} = require('./screen-binding');
function attachHost(screenApp, rhmiApp, hostState, options = {}) {
  if (!screenApp || typeof screenApp.bindHosts !== 'function' ||
      typeof screenApp.set !== 'function' || typeof screenApp.on !== 'function')
    throw new TypeError('ScreenApp bindHosts/set/on required');
  if (!rhmiApp || typeof rhmiApp.openState !== 'function' ||
      typeof rhmiApp.closeState !== 'function' || !hostState)
    throw new TypeError('RHMI host state required');
  const session = createRecorderSession(options);
  const render = () => applyScreen(screenApp, session.snapshot());
  screenApp.bindHosts({recorder: hostState}, {
    open: name => name === 'recorder' ? Promise.resolve(rhmiApp.openState(name)) : Promise.reject(Error('Unknown RHMI state')),
    close: name => name === 'recorder' ? Promise.resolve(rhmiApp.closeState(name)) : Promise.reject(Error('Unknown RHMI state'))
  });
  screenApp.on('show', render);
  // Hide/disconnect must not leave vehicle-derived data visible on return.
  screenApp.on('closed', () => { session.disconnect(); render(); });
  // Do not bind change events: this screen contains no vehicle controls.
  render();
  return Object.freeze({
    connect() { session.connect(); render(); },
    accept(packet) { const accepted = session.accept(packet); render(); return accepted; },
    disconnect() { session.disconnect(); render(); },
    refresh: render,
    snapshot: () => session.snapshot()
  });
}
module.exports = {attachHost};
