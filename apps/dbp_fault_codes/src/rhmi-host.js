'use strict';
/* Fault Codes renderer-to-RHMI host integration boundary.
 * Uses decoded results only; does not open TASU or send ECU requests. */
const {createController} = require('./controller');
const {bindRenderer} = require('./renderer-binding');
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
  screenApp.on('show', () => controller.render());
  // Startup intentionally shows no fabricated faults; a verified source must
  // explicitly call updateResults with decoded ECU data.
  controller.updateResults([]);
  return Object.freeze({
    updateResults: units => controller.updateResults(units),
    state: () => controller.state(),
    states: STATES
  });
}
module.exports = {attachHost,STATES};
