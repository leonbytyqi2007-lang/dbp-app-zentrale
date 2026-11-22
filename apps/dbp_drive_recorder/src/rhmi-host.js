'use strict';
/**
 * ID7 renderer/RHMI host boundary, not a standalone installable BMW app.
 * Caller supplies the host state and a verified data transport.
 */
const {createRecorderSession} = require('./live-session');
const {applyScreen} = require('./screen-binding');
const {createClipBrowser} = require('./clip-browser');
function attachHost(screenApp, rhmiApp, hostState, options = {}) {
  if (!screenApp || typeof screenApp.bindHosts !== 'function' ||
      typeof screenApp.set !== 'function' || typeof screenApp.on !== 'function')
    throw new TypeError('ScreenApp bindHosts/set/on required');
  if (!rhmiApp || typeof rhmiApp.openState !== 'function' ||
      typeof rhmiApp.closeState !== 'function' || !hostState)
    throw new TypeError('RHMI host state required');
  const session = createRecorderSession(options);
  const browser = createClipBrowser();
  const render = () => {
    const view = session.snapshot();
    const updates = applyScreen(screenApp, view);
    const selected = browser.snapshot(view);
    // Existing renderer has three values; expose selection via the notice text.
    if (selected.selected) screenApp.set('notice', {
      text: 'Aufnahme ' + (selected.index + 1) + '/' + selected.count +
        ' · ' + selected.selected.id + ' · Nur Anzeige'
    });
    return updates;
  };
  screenApp.bindHosts({recorder: hostState}, {
    open: name => name === 'recorder' ? Promise.resolve(rhmiApp.openState(name)) : Promise.reject(Error('Unknown RHMI state')),
    close: name => name === 'recorder' ? Promise.resolve(rhmiApp.closeState(name)) : Promise.reject(Error('Unknown RHMI state'))
  });
  screenApp.on('show', render);
  // Hide/disconnect must not leave vehicle-derived data visible on return.
  screenApp.on('closed', () => { session.disconnect(); browser.reset(); render(); });
  // Do not bind change events: this screen contains no vehicle controls.
  render();
  return Object.freeze({
    connect() { session.connect(); render(); },
    accept(packet) { const accepted = session.accept(packet); render(); return accepted; },
    disconnect() { session.disconnect(); browser.reset(); render(); },
    nextClip() { const selection = browser.next(session.snapshot()); render(); return selection; },
    previousClip() { const selection = browser.previous(session.snapshot()); render(); return selection; },
    selectedClip() { return browser.snapshot(session.snapshot()); },
    refresh: render,
    snapshot: () => session.snapshot()
  });
}
module.exports = {attachHost};
