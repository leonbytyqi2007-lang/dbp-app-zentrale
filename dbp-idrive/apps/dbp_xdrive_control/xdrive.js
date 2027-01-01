'use strict';
// Temporary read-only identification build. No actuator or state-changing diagnostic requests.
const DSC=0x29, LMV=0x19;
function readOnlyRequest(ecu,sid,d){
 return sid===0x22&&(ecu===DSC||ecu===LMV)&&Array.isArray(d)&&d.length===2&&d[0]===0xf1&&d[1]===0x50;
}
function index(r){
 return Array.isArray(r)&&r.length>=6&&r[0]===0x62&&r[1]===0xf1&&r[2]===0x50&&r.slice(3,6).every(b=>Number.isInteger(b)&&b>=0&&b<=255)
  ?r.slice(3,6).map(b=>('0'+b.toString(16)).slice(-2)).join('').toUpperCase():null;
}
class Control {
 constructor(exchange){this.exchange=exchange;this.active=false;this.busy=false;this.generation=0;this.dsc=null;this.lmv=null;}
 clear(){this.generation++;this.dsc=null;this.lmv=null;}
 setActive(on){if(this.active!==on){this.active=on;this.clear();}}
 async poll(){
  if(!this.active||this.busy)return;
  this.busy=true;this.clear();const g=this.generation;
  try{
   for(const pair of [[DSC,'dsc'],[LMV,'lmv']]){
    if(!this.active||g!==this.generation)return;
    let value=null;
    try{value=index(await this.exchange(pair[0],0x22,[0xf1,0x50]));}catch(e){}
    if(this.active&&g===this.generation)this[pair[1]]=value;
   }
  }finally{this.busy=false;}
 }
}
module.exports={Control,index,readOnlyRequest};
