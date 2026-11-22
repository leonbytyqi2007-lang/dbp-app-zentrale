'use strict';
/**
 * Read-only ENET transport simulation. Based on rawenet's transparent TCP
 * forwarding and Noah's HSFZ framing, but NEVER opens sockets or relays
 * diagnostics. One client at a time; no VIN, payloads or ECU identities.
 */
const createDecoder = require('./hsfz-stream-decoder').createDecoder;
function createSession() {
  let owner = null;
  let decoder = createDecoder();
  let stats = {frames:0,requests:0,acknowledgements:0,controls:0};
  function snapshot() {
    return Object.freeze({connected:owner !== null,frames:stats.frames,
      requests:stats.requests,acknowledgements:stats.acknowledgements,controls:stats.controls,
      ecuConnected:false,mhdCompatible:false,flashingAvailable:false});
  }
  return Object.freeze({
    connect:function(id) {
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id))
        throw TypeError('invalid local session id');
      if (owner !== null) throw Error('one client only');
      owner=id;
      decoder.reset();
      stats={frames:0,requests:0,acknowledgements:0,controls:0};
      return snapshot();
    },
    receive:function(id,chunk) {
      if (owner === null || owner !== id) throw Error('session not connected');
      let frames;
      try {frames=decoder.push(chunk);} catch(e) {owner=null;decoder.reset();throw e;}
      for (const f of frames) {
        stats.frames++;
        if (f.type === 1) stats.requests++;
        else if (f.type === 2) stats.acknowledgements++;
        else stats.controls++;
      }
      return snapshot();
    },
    disconnect:function(id) {
      if (owner === null || owner !== id) throw Error('session not connected');
      owner=null;
      decoder.reset();
      return snapshot();
    },
    snapshot:snapshot
  });
}
module.exports={createSession:createSession};
