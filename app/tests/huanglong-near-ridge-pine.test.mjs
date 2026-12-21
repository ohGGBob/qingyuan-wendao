import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const root=process.env.QY_HORIZON_SRC||process.cwd(),m={exports:{}};
new Function('module','require',buildSync({stdin:{contents:"export * as T from 'three';export * from './src/world/HuanglongFarSaddle';",resolveDir:root},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text)(m,createRequire(import.meta.url));
const {T,HorizonBands,foldBattleHorizon,foldFarSaddles}=m.exports;
const digest=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
const mat=new T.MeshBasicMaterial();
function landscape(compact,skipNear){
 class Probe extends HorizonBands{calls=[];grove(crest,count,seed,flag=false){this.calls.push([seed,count,flag]);if(skipNear&&seed===711)return;super.grove(crest,count,seed,flag)}}
 const horizon=new Probe();foldBattleHorizon(horizon,compact);const ridge=horizon.finish(new T.Group(),'horizon',mat).geometry;
 const far=new Probe();foldFarSaddles(far,compact);const saddle=far.finish(new T.Group(),'saddles',mat).geometry;
 return {ridge,saddle,calls:horizon.calls,far:far.calls};
}
for(const compact of [false,true]){
 test('far saddle and non-target skyline geometry/colour are byte-identical to the baseline, compact='+compact,()=>{
   const {ridge,saddle}=landscape(compact,true);
   const packed=g=>[g.attributes.position.array,g.attributes.color.array,g.index.array].map(digest).join(':');
   const fingerprint=digest(Buffer.from(packed(ridge)+'|'+packed(saddle)));
   assert.equal(fingerprint,compact?'bc7b2ebb767c9cc91832c1d144394e7bb06a5b55e653facf4bbd8b47da3f51bf':'36f8438ee3eb73da2ac3137fa542c5b68142c8f192b55cb56099633798ff50c3');
   ridge.dispose();saddle.dispose();
 });
 test('only nearest skyline receives asymmetric opaque pine crowns, compact='+compact,()=>{
   const {ridge,saddle,calls,far}=landscape(compact,false),bare=landscape(compact,true);
   assert.deepEqual(calls,[[711,compact?24:72,true],[712,compact?6:20,false]]);
   assert.ok(far.every(x=>x[2]===false));
   const extra=(ridge.index.count-bare.ridge.index.count)/3;
   assert.ok(extra>80*calls[0][1]&&extra<115*calls[0][1],'envelopes bounded at this LOD');
   const {ridge:next,saddle:nextSaddle}=landscape(compact,false);
   assert.equal(digest(next.attributes.position.array),digest(ridge.attributes.position.array));
   ridge.dispose();saddle.dispose();bare.ridge.dispose();bare.saddle.dispose();next.dispose();nextSaddle.dispose();
 });
}
