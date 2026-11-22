'use strict';
/* Input boundary for an eventual iDrive RHMI host. Accepts only explicit,
 * read-only navigation actions; never forwards arbitrary vehicle commands. */
const ACTIONS = Object.freeze({
  ECU_NEXT: 'nextEcu', ECU_PREVIOUS: 'prevEcu',
  PAGE_NEXT: 'nextPage', PAGE_PREVIOUS: 'prevPage'
});
function createInputAdapter(controller) {
  if (!controller || typeof controller.navigate !== 'function')
    throw Error('Fault Codes navigation controller required');
  function dispatch(event) {
    if (!event || typeof event !== 'object' || Array.isArray(event)) return false;
    if (event.type !== 'faultCodes.navigation' || typeof event.action !== 'string') return false;
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, event.action)) return false;
    return controller.navigate(ACTIONS[event.action]) === true;
  }
  return Object.freeze({dispatch, supportedActions: Object.freeze(Object.keys(ACTIONS))});
}
module.exports = {createInputAdapter};
