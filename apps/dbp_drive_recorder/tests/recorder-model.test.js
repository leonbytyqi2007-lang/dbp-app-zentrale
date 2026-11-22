'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {buildRecorderView} = require('../src/recorder-model');
test('unknown source is unavailable and never invents recordings', () => {
  const view = buildRecorderView(null);
  assert.equal(view.status, 'unavailable');
  assert.equal(view.clips.length, 0);
  assert.equal(view.readOnly, true);
});
test('accepts verified clip metadata without exposing controls', () => {
  const view = buildRecorderView({status:'idle',clips:[{id:'clip_1',createdAt:1000,durationSeconds:30}]});
  assert.equal(view.clips[0].durationSeconds,30);
  assert.equal(view.clips[0].id,'clip_1');
  assert.equal(view.startRecording,undefined);
});
test('rejects invalid and duplicate clips', () => {
  assert.throws(()=>buildRecorderView({status:'active',clips:[]}),/Invalid/);
  assert.throws(()=>buildRecorderView({status:'idle',clips:[{id:'../x',createdAt:1,durationSeconds:30}]}),/ID/);
  assert.throws(()=>buildRecorderView({status:'idle',clips:[{id:'x',createdAt:1,durationSeconds:30},{id:'x',createdAt:2,durationSeconds:30}]}),/duplicate/);
  assert.throws(()=>buildRecorderView({status:'idle',clips:[{id:'x',createdAt:1,durationSeconds:0}]}),/metadata/);
});
