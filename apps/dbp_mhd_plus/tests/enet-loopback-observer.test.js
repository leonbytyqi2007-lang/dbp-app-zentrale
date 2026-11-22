'use strict';
const assert=require('assert');
const fs=require('fs');
const net=require('net');
const path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-loopback-observer.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/enet-loopback-observer.js'),'utf8'));
const create=require('../src/enet-loopback-observer').createLoopbackObserver;
assert.throws(()=>create(),/opt-in/);
assert.throws(()=>create({enabled:true,port:65536}),RangeError);
const observer=create({enabled:true,port:0});
const server=observer.start();
server.on('listening',function(){
  assert.strictEqual(server.address().address,'127.0.0.1');
  const socket=net.connect(server.address().port,'127.0.0.1',function(){
    socket.write(Buffer.from('000000050001f41222f190','hex'));
  });
  socket.on('data',function(){throw Error('observer must never impersonate ECU');});
  socket.on('error',function(e){throw e;});
  let attempts=0;
  const interval=setInterval(function(){
    attempts++;
    if(observer.status().frames===1){
      clearInterval(interval);
      assert.strictEqual(observer.status().ecuConnected,false);
      assert.strictEqual(observer.status().flashingAvailable,false);
      observer.stop(function(){
        assert.strictEqual(observer.status().active,false);
        console.log('PASS: opt-in loopback TCP observer parses HSFZ without ECU forwarding');
      });
    } else if(attempts>40) {
      clearInterval(interval);observer.stop();
      throw Error('loopback frame not observed');
    }
  },25);
});
