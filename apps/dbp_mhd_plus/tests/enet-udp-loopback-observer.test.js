'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const dgram=require('dgram');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-udp-loopback-observer.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/enet-udp-loopback-observer.js'),'utf8'));
const create=require('../src/enet-udp-loopback-observer').createUdpObserver;
assert.throws(()=>create(),/opt-in/);
assert.throws(()=>create({enabled:true,port:65536}),RangeError);
const observer=create({enabled:true});
const server=observer.start();
assert.throws(()=>observer.start(),/already started/);
server.on('listening',function(){
  assert.strictEqual(server.address().address,'127.0.0.1');
  const client=dgram.createSocket('udp4');
  let replied=false;
  client.on('message',function(){replied=true;});
  client.send(Buffer.from('000000000011','hex'),server.address().port,'127.0.0.1');
  let attempts=0;
  const interval=setInterval(function(){
    attempts++;
    if(observer.status().probes===1) {
      clearInterval(interval);
      setTimeout(function(){
        assert.strictEqual(replied,false);
        assert.strictEqual(observer.status().discoveryResponding,false);
        assert.strictEqual(observer.status().vehicleVerified,false);
        assert.strictEqual(observer.status().flashingAvailable,false);
        client.close();
        observer.stop(function(){
          assert.strictEqual(observer.status().active,false);
          console.log('PASS: passive UDP loopback observes ENET probe without advertising ECU');
        });
      },30);
    } else if(attempts>40) {
      clearInterval(interval);client.close();observer.stop();
      throw Error('UDP probe not observed');
    }
  },25);
});
