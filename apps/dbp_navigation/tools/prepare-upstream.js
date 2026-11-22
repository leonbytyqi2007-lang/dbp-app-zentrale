'use strict';
// Fetch a reproducible copy of the original Maps on cluster sources.
// This is a developer-only preparation step: it never installs or patches a car.
// Usage: node apps/dbp_navigation/tools/prepare-upstream.js [destination]
const fs=require('fs');
const path=require('path');
const cp=require('child_process');
const meta=require('../upstream.json');
const sha=meta.upstream.commit;
if(!/^[0-9a-f]{40}$/.test(sha))throw Error('Missing pinned upstream commit');
const dest=path.resolve(process.argv[2]||'dist/dbp-navigation-upstream');
if(fs.existsSync(dest))throw Error('Destination already exists: '+dest);
fs.mkdirSync(path.dirname(dest),{recursive:true});
const url='https://github.com/'+meta.upstream.repository+'.git';
try{
  cp.execFileSync('git',['clone','--no-checkout',url,dest],{stdio:'inherit'});
  cp.execFileSync('git',['-C',dest,'checkout','--detach',sha],{stdio:'inherit'});
  const actual=cp.execFileSync('git',['-C',dest,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
  if(actual!==sha)throw Error('Upstream commit mismatch');
  for(const p of ['apps/robertn_waze_cluster/mgu-app.json','apps/robertn_waze_cluster/src/waze_cluster_control.js','native/cluster-render','native/waze-on-cluster']){
    if(!fs.existsSync(path.join(dest,p)))throw Error('Missing upstream component: '+p);
  }
  console.log('Pinned upstream sources prepared:',actual);
  console.log('NOT installed on any head unit. Follow upstream mgu Store dependencies for deployment.');
}catch(err){
  console.error('Upstream preparation failed:',err.message);
  process.exitCode=1;
}
