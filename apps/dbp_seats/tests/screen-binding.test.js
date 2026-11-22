'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createSeatSession} = require('../src/live-session');
const {screenUpdates,applyScreen} = require('../src/screen-binding');
test('seat screen shows unknown before verified data and after timeout',()=>{
  let now=10000; const session=createSeatSession({maxAgeMs:1000,clock:()=>now});
  assert.equal(screenUpdates(session.snapshot()).value0.text,'--');
  session.connect();
  session.accept({sequence:1,receivedAt:now,seats:[{side:'driver',heating:2,ventilation:0}]});
  assert.equal(screenUpdates(session.snapshot()).value0.text,'Heizung 2 · Belüftung 0');
  assert.equal(screenUpdates(session.snapshot()).value1.text,'--');
  const updates=[]; applyScreen({set:(name,opts)=>updates.push([name,opts])},session.snapshot());
  assert.equal(updates.length,4);
  now+=1001; assert.equal(screenUpdates(session.snapshot()).value0.text,'--');
});
