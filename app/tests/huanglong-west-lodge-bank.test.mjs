import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const root=process.cwd(),mod={exports:{}};
const bundle=buildSync({stdin:{contents:"export * from './src/world/HuanglongWestLodgeBank';export {ridgeHeight} from './src/world/HuanglongRidge';",resolveDir:root,loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false});
new Function('module','require',bundle.outputFiles[0].text)(mod,createRequire(import.meta.url));
const {westLodgeBank,ridgeHeight}=mod.exports;
function record(lite){
 const faces=[],sticks=[],samples=[];
 westLodgeBank({quad:(...a)=>faces.push(a.slice(0,4)),tri:(...a)=>faces.push(a.slice(0,3)),beam:(a,b,r,k,t,n)=>sticks.push({a,b,r,t,n})},
    (x,z)=>{samples.push([x,z]);return ridgeHeight(x,z)},lite);
 return {faces,sticks,samples};
}
test('west grove: every stone sits on the true ridge triangles; tree and needles stay on the unwalked bank',()=>{
 for(const lite of [false,true]){
   const {faces,sticks,samples}=record(lite),trunk=sticks[0];
   assert.ok(Math.abs(trunk.a[1]-ridgeHeight(trunk.a[0],trunk.a[2])+.03)<1e-7);
   // Each stone's bottom polygon samples all corners rather than a single
   // centre. Every sample matches a vertex buried 85 mm in the real ground.
   let roots=0;
   for(const verts of faces)for(const [x,y,z] of verts){
     assert.ok([x,y,z].every(Number.isFinite));assert.ok(x<-23.1&&z>23&&z<32,'no shoulder scenery inside path');
     if(Math.abs(y-ridgeHeight(x,z)+.085)<1e-7)roots++;
   }
   assert.ok(roots>=50&&samples.length>=30);
   for(const b of sticks)for(const [x,,z] of [b.a,b.b])assert.ok(x+b.r<-23.1&&z>23&&z<32);
 }
});
test('west grove: same roots at both detail levels, bounded static tessellation, deterministic color batch',()=>{
 const hi=record(false),lo=record(true);
 assert.deepEqual(hi.sticks,record(false).sticks);
 assert.deepEqual(lo.faces,record(true).faces);
 assert.deepEqual(hi.sticks.map(v=>[v.a,v.b]),lo.sticks.map(v=>[v.a,v.b]));
 const tri=({faces,sticks})=>faces.reduce((n,a)=>n+a.length-2,0)+sticks.reduce((n,b)=>n+2*b.n,0);
 assert.ok(tri(lo)<tri(hi)&&tri(lo)<400&&tri(hi)<750);
});
