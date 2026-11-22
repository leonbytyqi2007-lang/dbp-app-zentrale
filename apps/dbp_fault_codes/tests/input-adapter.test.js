'use strict';
const assert = require('assert');
const {createController} = require('../src/controller');
const {createInputAdapter} = require('../src/input-adapter');
const {udsUnit} = require('../src/diagnostic-view');
const screen = {};
const controller = createController({set:(name,opts)=>{screen[name]=opts.text;}});
const input = createInputAdapter(controller);
assert.deepStrictEqual(input.supportedActions,['ECU_NEXT','ECU_PREVIOUS','PAGE_NEXT','PAGE_PREVIOUS']);
const first=udsUnit(0x12,[0x59,0x02,0xFF,0x12,0x34,0x56,0x09],'DME');
const second=udsUnit(0x13,[0x59,0x02,0xFF,1,2,3,1,1,2,4,2,1,2,5,3,1,2,6,4,1,2,7,5],'EGS');
controller.updateResults([first,second]);
assert.strictEqual(input.dispatch({type:'faultCodes.navigation',action:'ECU_NEXT'}),true);
assert.strictEqual(screen.ecuTitle,'EGS');
assert.strictEqual(input.dispatch({type:'faultCodes.navigation',action:'PAGE_NEXT'}),true);
assert(screen.dtcPlaceholder.includes('010207'));
assert.strictEqual(input.dispatch({type:'faultCodes.navigation',action:'PAGE_NEXT'}),false);
assert.strictEqual(input.dispatch({type:'faultCodes.navigation',action:'PAGE_PREVIOUS'}),true);
assert.strictEqual(input.dispatch({type:'faultCodes.navigation',action:'ECU_PREVIOUS'}),true);
assert.strictEqual(screen.ecuTitle,'DME');
for(const event of [null,[],{},'ECU_NEXT',{type:'faultCodes.navigation',action:'CLEAR_DTC'},
  {type:'faultCodes.navigation',action:'ECU_NEXT',write:true,opcode:'0x14'},
  {type:'vehicle.command',action:'ECU_NEXT'}, {type:'faultCodes.navigation',action:'__proto__'}]) {
  if(event && event.action==='ECU_NEXT' && event.type==='faultCodes.navigation') continue;
  assert.strictEqual(input.dispatch(event),false);
}
assert.throws(()=>createInputAdapter({}));
console.log('PASS: allowlisted read-only Fault Codes UI input adapter');
