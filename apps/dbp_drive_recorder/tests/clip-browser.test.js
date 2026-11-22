'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createClipBrowser} = require('../src/clip-browser');
const clips = [{id:'old',createdAt:100,durationSeconds:10},{id:'new',createdAt:200,durationSeconds:20}];
const view = {status:'idle',clips};
test('browse clips newest first and wrap without modifying vehicle data',()=>{
 const browser=createClipBrowser();
 assert.equal(browser.snapshot(view).selected.id,'new');
 assert.equal(browser.next(view).selected.id,'old');
 assert.equal(browser.next(view).selected.id,'new');
 assert.equal(browser.previous(view).selected.id,'old');
 assert.deepEqual(clips.map(c=>c.id),['old','new']);
});
test('selection survives updates and resets when data unavailable',()=>{
 const browser=createClipBrowser();
 browser.next(view);
 assert.equal(browser.snapshot({status:'recording',clips:[...clips,{id:'latest',createdAt:300,durationSeconds:5}]}).selected.id,'old');
 assert.equal(browser.snapshot({status:'unavailable',clips}).selected,null);
 assert.equal(browser.snapshot(view).selected.id,'new');
 assert.throws(()=>browser.next(view,0),/Invalid direction/);
});
