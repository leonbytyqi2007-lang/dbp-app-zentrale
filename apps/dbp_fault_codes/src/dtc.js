'use strict';
// Pure SAE J2012/J1979 two-byte powertrain DTC decoding.
// Does not communicate with a vehicle or clear any diagnostic memory.
function decodePair(a,b) {
  if (![a,b].every(n=>Number.isInteger(n)&&n>=0&&n<=255)) throw Error('Invalid DTC bytes');
  const families=['P','C','B','U'];
  return families[(a>>6)&3]+((a>>4)&3).toString(16).toUpperCase()+(a&15).toString(16).toUpperCase()+(b>>4).toString(16).toUpperCase()+(b&15).toString(16).toUpperCase();
}
function parseMode03(response) {
  if (!Array.isArray(response)||response[0]!==0x43) throw Error('Not a positive Mode 03 response');
  if ((response.length-1)%2) throw Error('Truncated DTC response');
  const codes=[];
  for(let i=1;i<response.length;i+=2) {
    if(response[i]===0&&response[i+1]===0) continue;
    const code=decodePair(response[i],response[i+1]);
    if(codes.indexOf(code)<0) codes.push(code);
  }
  return codes;
}
module.exports={decodePair,parseMode03};
