'use strict';
/* Offline TCP HSFZ stream decoder. TCP is a byte stream: one chunk can contain
 * half a frame or several frames. Never opens sockets or forwards ECU data.
 * Only returns header metadata; payload bytes never leave the decoder.
 */
const MAX_FRAME = 1024 * 1024;
const MAX_BUFFER = MAX_FRAME + 6;
function createDecoder() {
  let pending = Buffer.alloc(0);
  let failed = false;
  function push(chunk) {
    if (failed) throw Error('decoder must be reset after invalid frame');
    if (!Buffer.isBuffer(chunk)) throw TypeError('expected Buffer');
    if (chunk.length > MAX_BUFFER || pending.length + chunk.length > MAX_BUFFER) {
      failed = true;
      pending = Buffer.alloc(0);
      throw Error('HSFZ stream buffer limit exceeded');
    }
    pending = Buffer.concat([pending, chunk]);
    const frames = [];
    while (pending.length >= 6) {
      const size = pending.readUInt32BE(0);
      const type = pending.readUInt16BE(4);
      if (size > MAX_FRAME || ((type === 1 || type === 2) && size < 2)) {
        failed = true;
        pending = Buffer.alloc(0);
        throw Error('invalid HSFZ frame header');
      }
      if (pending.length < size + 6) break;
      frames.push(Object.freeze({type:type,payloadLength:size,
        kind:type === 1 ? 'diagnostic_request' : type === 2 ? 'transfer_acknowledgement' : 'control'}));
      pending = pending.slice(size + 6);
    }
    return Object.freeze(frames);
  }
  return Object.freeze({
    push:push,
    bufferedBytes:function(){return pending.length;},
    reset:function(){pending=Buffer.alloc(0);failed=false;}
  });
}
module.exports = {createDecoder:createDecoder};
