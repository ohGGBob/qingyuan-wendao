import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url),m={exports:{}};
const out=buildSync({stdin:{contents:'export * as T from "three";export {HuanglongLampClashScene} from "./src/story/HuanglongLampClashScene";export {clashView} from "./src/story/HuanglongLampClashView";',resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false});
new Function('module','require',out.outputFiles[0].text)(m,req);
const {T,HuanglongLampClashScene,clashView}=m.exports;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function sample(art,t,W,H,stage='lotusWicker'){
 const clock=58+t,h=v(9,.2,-3),w=v(5,.1,6),q={stage,elapsed:t,clock,page:0};
 art.ally(w,stage,t,clock,stage==='lotusWicker'?9:8);
 const f=clashView(q,W/H,art.reduced,h,w),c=new T.PerspectiveCamera(f.fov,W/H,.12,180);
 c.position.copy(f.eye);c.lookAt(f.focus);c.updateMatrixWorld(true);
 const px=p=>{const q=p.clone().project(c);return new T.Vector2((1+q.x)*W/2,(1-q.y)*H/2);};
 return {gap:px(art.left).distanceTo(px(art.right)),yaw:art.actor.head.rotation.y,ankle:art.actor.root.position.toArray()};
}
for(const [W,H,required] of [[390,810,23],[960,540,30]]){
 test('basket reveal separates the real palms and glances towards the carried basket, then settles: '+W+'x'+H,()=>{
  const normal=new HuanglongLampClashScene(new T.Group(),false,W<H);
  const reduced=new HuanglongLampClashScene(new T.Group(),true,W<H);
  try {
   for(const t of [.67,.90]){
    const a=sample(normal,t,W,H),b=sample(reduced,t,W,H);
    assert.ok(a.gap>required,'projected palms too close: '+a.gap);
    assert.ok(a.yaw>.45&&b.yaw<.02,'only normal view glances');
    assert.deepEqual(a.ankle,b.ankle);
   }
   for(const [t,stage] of [[.05,'lotusWicker'],[1.55,'lotusWicker'],[2.0,'lotusSiphon']]){
    assert.ok(Math.abs(sample(normal,t,W,H,stage).yaw)<.025,'glance outside reveal');
   }
  } finally { normal.dispose();reduced.dispose(); }
 });
}
