'use strict';
const assert=require('assert'),net=require('net'),dgram=require('dgram'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-vin-read-probe.js'),'utf8'),
 fs.readFileSync(path.join(root,'package/src/enet-vin-read-probe.js'),'utf8'));
const probe=require('../src/enet-vin-read-probe');
const base={explicitConsent:true,allowVinRead:true,localAddress:'127.0.0.1',
 targetAddress:'127.0.0.2',netmask:'255.0.0.0',timeoutMs:120,tcpTimeoutMs:300};
function frame(type,body){
 const b=Buffer.alloc(6+body.length);b.writeUInt32BE(body.length,0);
 b.writeUInt16BE(type,4);body.copy(b,6);return b;
}
async function run(){
 await assert.rejects(probe.readVin(Object.assign({},base,{allowVinRead:false})),/consent/);
 const absent=await probe.readVin(base);
 assert.strictEqual(absent.gatewayVerified,false);
 const udp=dgram.createSocket('udp4'),requests=[];
 let tcp,negativeOnly=false;
 try {
  await new Promise(function(resolve,reject){udp.once('error',reject);
   udp.bind(6811,'127.0.0.2',function(){udp.removeListener('error',reject);resolve();});});
  udp.on('message',function(message,peer){
   if(!message.equals(Buffer.from('000000000011','hex'))) return;
   udp.send(frame(0x11,Buffer.from('BMWVINWBS12345678901234')),peer.port,peer.address);
  });
  tcp=net.createServer(function(socket){
   socket.on('data',function(data){
    requests.push(data.toString('hex'));
    // Split the HSFZ positive diagnostic reply across two TCP packets.
    const answer=frame(1,Buffer.concat([
     Buffer.from('dff462f190','hex'),Buffer.from('WBS12345678901234')]));
    socket.write(frame(2,Buffer.from('dff4','hex')));
    // A valid-looking VIN addressed to another tester must not count.
    socket.write(frame(1,Buffer.concat([
     Buffer.from('dff562f190','hex'),Buffer.from('WBS12345678901234')])));
    if(!negativeOnly){
     socket.write(answer.slice(0,9));
     socket.write(answer.slice(9));
    }
   });
  });
  await new Promise(function(resolve,reject){tcp.once('error',reject);
   tcp.listen(6801,'127.0.0.2',function(){tcp.removeListener('error',reject);resolve();});});
  const result=await probe.readVin(base);
  assert.deepStrictEqual(requests,['000000050001f4df22f190']);
  assert.strictEqual(result.gatewayVerified,true);
  assert.strictEqual(result.vinRead,true);
  assert.strictEqual(result.ecuConnected,false);
  assert.strictEqual(result.mhdCompatible,false);
  assert.strictEqual(result.flashingAvailable,false);
  negativeOnly=true;
  const rejected=await probe.readVin(base);
  assert.strictEqual(rejected.gatewayVerified,true);
  assert.strictEqual(rejected.vinRead,false);
  assert.strictEqual(rejected.ecuConnected,false);
  assert.strictEqual(rejected.flashingAvailable,false);
 } finally {
  await new Promise(function(resolve){udp.close(resolve);});
  if(tcp) await new Promise(function(resolve){tcp.close(resolve);});
 }
 console.log('PASS: opt-in read-only ENET VIN request and fragmented reply over real sockets');
}
run().catch(function(e){console.error(e);process.exitCode=1;});
