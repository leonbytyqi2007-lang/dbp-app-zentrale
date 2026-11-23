'use strict';
const assert=require('node:assert/strict');
const net=require('node:net');
const {createBridge}=require('../src/enet-loopback-bridge');
async function listen(server){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});return server.address().port;}
async function run(){
 const upstream=net.createServer(s=>s.pipe(s));const port=await listen(upstream);
 const bridge=createBridge({testLoopback:true,upstreamHost:'127.0.0.1',upstreamPort:port});
 const bind=await bridge.start();
 const client=net.connect(bind.port,'127.0.0.1');
 await new Promise((resolve,reject)=>{client.once('connect',resolve);client.once('error',reject);});
 const expected=Buffer.from('000000050001f4df22f190','hex');
 const received=await new Promise((resolve,reject)=>{client.once('data',resolve);client.once('error',reject);client.write(expected);});
 assert.deepEqual(received,expected,'transparent bytes must survive the bridge unchanged');
 assert.equal(bridge.status().sessions,1);
 assert.equal(bridge.status().bytesToGateway,expected.length);
 assert.equal(bridge.status().bytesToPhone,expected.length);
 assert.equal(bridge.status().flashingAvailable,false);
 client.destroy();
 await bridge.stop();
 await new Promise(resolve=>upstream.close(resolve));
 await assert.rejects(createBridge({upstreamHost:'127.0.0.1',upstreamPort:6801}).start(),/loopback/);
 console.log('PASS: isolated ENET bridge forwards real bidirectional TCP bytes only to a synthetic loopback gateway');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
