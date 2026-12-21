import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const root=process.cwd(),req=createRequire(import.meta.url);
function load(source,dir){
 const code=buildSync({stdin:{contents:source,resolveDir:dir,loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text;
 const m={exports:{}};new Function('module','require',code)(m,req);return m.exports;
}
const {lodgeFootfall,HL_ROOM,buildHuanglongLodge}=load("export * from './src/world/HuanglongLodge'",root);
const lines=[];
const b={box(x,y,z,w,h,d){lines.push({x,y,z,w,h,d});},quad(){},beam(){},pillar(){},tri(){},ring(){}};
buildHuanglongLodge(b,b,()=>{},()=>{},()=>{},true);
test('the centre of every rendered tread is timber, but the ground below a high tread or landing is not',()=>{
 const t=lines.filter(a=>Math.abs(a.w-2.32)<1e-6&&Math.abs(a.h-.176)<1e-6);
 assert.equal(t.length,20);
 for(const {x,y,z,h} of t)assert.equal(lodgeFootfall(x,y+h/2,z),'wood');
 const highest=t.at(-1);assert.equal(lodgeFootfall(highest.x,24,highest.z),undefined);
 assert.equal(lodgeFootfall(HL_ROOM.landing.x,HL_ROOM.landing.y,HL_ROOM.landing.z),'wood');
 assert.equal(lodgeFootfall(HL_ROOM.landing.x,24,HL_ROOM.landing.z),undefined);
 assert.equal(lodgeFootfall(HL_ROOM.foot.x,HL_ROOM.foot.y,HL_ROOM.foot.z),undefined);
});
test('timber, understorey and upstairs reed mat use both sole height and the actual footprint',()=>{
 const {x,y,z}=HL_ROOM.mat;
 assert.equal(lodgeFootfall(x,y,z),'reed');assert.equal(lodgeFootfall(x,y,z+1.09),'reed');
 assert.equal(lodgeFootfall(x,24.036,z),'wood');assert.equal(lodgeFootfall(x+1.17,y,z),'wood');
 assert.equal(lodgeFootfall(x,25.7,z),undefined);assert.equal(lodgeFootfall(x,24,23),undefined);
 assert.equal(lodgeFootfall(-10,27.4,32),undefined);assert.equal(lodgeFootfall(-20.68,24,24.2),undefined);
});
test('actual step mixer schedules a wood resonance, damped mat or stone voice; shared throttle suppresses doubles',()=>{
 // Access the existing mixer only in this test bundle. Public surface remains
 // untouched. These mocks observe oscillator/filter calls, not decoded sound.
 const dir=join(root,'src/audio'),src=readFileSync(join(dir,'Soundscape.ts'),'utf8');
 const {Ensemble}=load(src+'\nexport {Ensemble}',dir);
 const emitted=[],v={mental:{play:()=>false},ctx:{currentTime:1,state:'running'},cooldown:new Map(),voices:new Set(),
  previousStep:0,stepSide:1,route(){return{}},tone(_out,t,f1,f2,d,amp){emitted.push(['tone',f1,f2,d,amp]);},wash(_out,t,f1,f2,d,amp){emitted.push(['wash',f1,f2,d,amp]);}};
 for(const [name,shape] of [['wood',['tone','wash','tone','tone']],['reed',['tone','wash']],['stone',['tone','wash','tone','wash']]]){
  v.ctx.currentTime+=1;emitted.length=0;Ensemble.prototype.play.call(v,'step-'+name,.5);
  assert.deepEqual(emitted.map(e=>e[0]),shape);
  assert.ok(emitted.every(e=>e.slice(1).every(n=>Number.isFinite(n)&&n>0)));
  if(name==='wood')assert.equal(emitted[2][2],166);
  if(name==='reed')assert.equal(emitted[1][2],288);
  if(name==='stone')assert.equal(emitted[2][2],305);
  Ensemble.prototype.play.call(v,'step-'+name,.5);assert.equal(emitted.length,shape.length);
 }
});
