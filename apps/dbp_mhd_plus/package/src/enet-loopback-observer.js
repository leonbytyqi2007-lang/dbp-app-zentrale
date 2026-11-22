'use strict';
/* Explicitly opt-in LOCALHOST TCP HSFZ observer for desktop integration tests.
 * Not a vehicle gateway: no hotspot bind, ECU access, replies or flash support.
 * No packet logging or storage. Only starts with explicit enabled:true.
 */
const net=require('net');
const createDecoder=require('./hsfz-stream-decoder').createDecoder;
function createLoopbackObserver(options) {
  options=options||{};
  const port=options.port===undefined?0:options.port;
  if (!Number.isInteger(port)||port<0||port>65535) throw RangeError('invalid port');
  if (options.enabled!==true) throw Error('explicit observer opt-in required');
  let client=null,frames=0,server=null;
  function status() {return Object.freeze({active:!!server,clientConnected:!!client,frames:frames,
    ecuConnected:false,flashingAvailable:false});}
  return Object.freeze({
    start:function() {
      if (server) throw Error('already started');
      server=net.createServer(function(socket) {
        if (client) {socket.destroy();return;}
        client=socket;
        const decoder=createDecoder();
        socket.setNoDelay(true);
        // Never impose an arbitrary idle timeout: a real programming session
        // may legitimately wait for the ECU longer than a diagnostic poll.
        // This observer does not forward or authorize programming.
        socket.on('data',function(chunk) {
          try {
            const observed=decoder.push(chunk);
            frames+=observed.length;
            // No diagnostic response: an observer must not impersonate an ECU.
          } catch(e) {socket.destroy();}
        });
        socket.on('error',function(){});
        socket.on('close',function(){if(client===socket)client=null;decoder.reset();});
      });
      server.on('error',function(){});
      server.listen(port,'127.0.0.1');
      return server;
    },
    stop:function(done) {
      if (!server) throw Error('not started');
      const s=server;server=null;
      if(client)client.destroy();
      s.close(done);
    },
    status:status
  });
}
module.exports={createLoopbackObserver:createLoopbackObserver};
