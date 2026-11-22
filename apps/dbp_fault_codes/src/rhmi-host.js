'use strict';
/* Fault Codes renderer-to-RHMI host integration boundary.
 * Uses decoded results only; does not open TASU or send ECU requests. */
const {createController} = require('./controller');
const {bindRenderer} = require('./renderer-binding');
const {decodeReports} = require('./report-intake');
const {applySessionToController} = require('./session-screen-bridge');
const STATES = Object.freeze(['overview','details']);
function attachHost(screenApp, rhmiApp, hosts) {
  if (!screenApp || typeof screenApp.bindHosts !== 'function' || typeof screenApp.on !== 'function')
    throw Error('ScreenApp with bindHosts/on required');
  if (!rhmiApp || typeof rhmiApp.openState !== 'function' || typeof rhmiApp.closeState !== 'function')
    throw Error('RHMI openState/closeState required');
  if (!hosts || !STATES.every(name => hosts[name])) throw Error('Missing Fault Codes RHMI host states');
  const controller = createController(screenApp);
  screenApp.bindHosts(hosts, {
    open: name => {
      if (!STATES.includes(name)) return Promise.reject(Error('Unknown RHMI state'));
      return Promise.resolve(rhmiApp.openState(name));
    },
    close: name => {
      if (!STATES.includes(name)) return Promise.reject(Error('Unknown RHMI state'));
      return Promise.resolve(rhmiApp.closeState(name));
    }
  });
  bindRenderer(screenApp, controller);
  // Header tabs are page navigation only, never diagnostic commands.
  // Reject out-of-range selections rather than forwarding arbitrary state names.
  screenApp.on('change', (name, opts) => {
    if (name !== 'header' && name !== 'detailHeader') return;
    if (!opts || !Number.isInteger(opts.sel) || opts.sel < 0 || opts.sel >= STATES.length) return;
    const target = STATES[opts.sel];
    if (screenApp.st && screenApp.st.name === target) return;
    Promise.resolve().then(() => screenApp.nav.open(target)).catch(() => {});
  });
  screenApp.on('show', () => controller.render());
  // Startup intentionally shows no fabricated faults; a verified source must
  // explicitly call updateResults with decoded ECU data.
  controller.updateResults([]);
  // Explicitly discard stale diagnostics when the source disconnects or a session ends.
  // A rejected batch leaves the last valid snapshot untouched (atomic decode).
  return Object.freeze({
    updateResults: units => controller.updateResults(units),
    acceptReplies: reports => controller.updateResults(decodeReports(reports)),
    // Only a completed, validated OBD-II scan may update the RHMI screen.
    acceptDiagnosticSession: state => applySessionToController(controller, state),
    disconnect: () => controller.updateResults([]),
    state: () => controller.state(),
    states: STATES
  });
}
module.exports = {attachHost,STATES};
