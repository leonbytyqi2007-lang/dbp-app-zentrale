'use strict';
/* Real renderer change-event boundary; RHMI host hookup is still pending.
 * Every touch is mapped to one of four read-only navigation operations. */
const {createInputAdapter} = require('./input-adapter');
const BUTTONS = Object.freeze({
  ecuPrev:'ECU_PREVIOUS', ecuNext:'ECU_NEXT',
  pagePrev:'PAGE_PREVIOUS', pageNext:'PAGE_NEXT'
});
function bindRenderer(screenApp, controller) {
  if (!screenApp || typeof screenApp.on !== 'function') throw Error('ScreenApp.on required');
  const input = createInputAdapter(controller);
  const handler = (name, options) => {
    if (!Object.prototype.hasOwnProperty.call(BUTTONS,name)) return;
    if (!options || !Number.isInteger(options.sel) || options.sel !== 0) return;
    input.dispatch({type:'faultCodes.navigation',action:BUTTONS[name]});
    // Buttons are actions, not persisted state: release selection after press.
    if (typeof screenApp.set === 'function') screenApp.set(name,{sel:-1});
  };
  screenApp.on('change',handler);
  return handler;
}
module.exports={bindRenderer};
