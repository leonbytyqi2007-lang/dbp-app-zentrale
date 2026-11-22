'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createRecorderSession} = require('../src/live-session');
const {screenUpdates,applyScreen} = require('../src/screen-binding');
test('recorder screen displays verified metadata, then clears stale values',()=>{
  let now=10000; const session=createRecorderSession({maxAgeMs:1000,clock:()=>now});
  assert.equal(screenUpdates(session.snapshot()).value1.text,'--');
  session.connect();
  session.accept({sequence:1,receivedAt:now,status:'idle',clips:[{id:'a',createdAt:100,durationSeconds:15},{id:'b',createdAt:200,durationSeconds:30}]});
  const view=screenUpdates(session.snapshot());
  assert.equal(view.value0.text,'BEREIT');assert.equal(view.value1.text,'2');assert.equal(view.value2.text,'0:30 min');
  const updates=[];applyScreen({set:(name,opts)=>updates.push([name,opts])},session.snapshot());
  assert.equal(updates.length,4);
  session.disconnect();assert.equal(screenUpdates(session.snapshot()).value1.text,'--');
});

test('recording state and long clip duration use iDrive labels',()=>{
  const view=screenUpdates({status:'recording',clips:[{id:'x',createdAt:5,durationSeconds:125}]});
  assert.equal(view.value0.text,'AUFNAHME');
  assert.equal(view.value2.text,'2:05 min');
});
