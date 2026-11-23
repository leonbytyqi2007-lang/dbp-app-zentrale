'use strict';
/* Transport prototype: transparent, loopback-only ENET TCP relay.
 * It is intentionally NOT a vehicle adapter or production flash transport.
 * No discovery responder, TASU access, or real ECU network allowed.
 */
const net=require('node:net');
function createBridge(options){
 options=options||{};
 if(options.testLoopback!==true||options.upstreamHost!=='127.0.0.1'||
   !Number.isInteger(options.upstreamPort)||options.upstreamPort<1||options.upstreamPort>65535)
  throw Error('loopback-only synthetic gateway required');
 let server=null,client=null,gateway=null,sessions=0,bytesToGateway=0,bytesToPhone=0;
 function status(){return Object.freeze({active:!!server,sessions,clientConnected:!!client,
  bytesToGateway,bytesToPhone,ecuConnected:false,mhdCompatible:false,flashingAvailable:false});}
 function stop(){return new Promise(resolve=>{
  if(client)client.destroy();if(gateway)gateway.destroy();
  const s=server;server=null;if(!s)return resolve();s.close(()=>resolve());
 });}
 function start(){
  if(server)return Promise.reject(Error('bridge already started'));
  return new Promise((resolve,reject)=>{
   const s=net.createServer(phone=>{
    if(client){phone.destroy();return;}
    client=phone;sessions++;
    const ecu=net.connect(options.upstreamPort,'127.0.0.1');gateway=ecu;
    const teardown=()=>{phone.destroy();ecu.destroy();};
    phone.setTimeout(15000,teardown);ecu.setTimeout(15000,teardown);
    phone.on('data',chunk=>{bytesToGateway+=chunk.length;});
    ecu.on('data',chunk=>{bytesToPhone+=chunk.length;});
    phone.on('error',teardown);ecu.on('error',teardown);
    phone.on('close',()=>{if(client===phone)client=null;teardown();});
    ecu.on('close',()=>{if(gateway===ecu)gateway=null;phone.destroy();});
    phone.pipe(ecu);ecu.pipe(phone);
   });server=s;
   s.once('error',err=>{server=null;reject(err);});
   s.listen(0,'127.0.0.1',()=>resolve(Object.freeze({address:'127.0.0.1',port:s.address().port})));
  });
 }
 return Object.freeze({start,stop,status});
}
module.exports={createBridge};
