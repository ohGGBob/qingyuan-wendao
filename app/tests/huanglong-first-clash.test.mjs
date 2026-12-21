import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
const m={exports:{}};
new Function('module','require',buildSync({stdin:{contents:'export * from "./src/story/HuanglongFirstClash";export * from "./src/story/HuanglongFirstClashView";export * from "./src/story/HuanglongFirstClashText";export * from "./src/story/HuanglongComet";export * from "./src/story/NascentWitnesses";export * as T from "three"',resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text)(m,createRequire(import.meta.url));
const {FirstClash,FirstClashView,clashText,T,makeSupportingRole,inBlack,inBlue}=m.exports;
function advance(c,dt,a,b,from){let n=0;while(c.phase===from&&n++<5000)c.tick(dt,a,b);assert(n<5000)}
for(const dt of [1/60,1/30,.08])for(const dir of [-1,1])test('ch731: separate dodge axes, fail/retry/plant/net '+dt+' '+dir,()=>{
 const c=new FirstClash();assert(!c.net(0,0));
 c.tick(NaN,0,0);assert.equal(c.age,0);
 advance(c,dt,0,-1,'black');assert.equal(c.z,0);
 advance(c,dt,1,0,'straight');assert.equal(c.phase,'retry');assert(!c.net(0,0));
 advance(c,dt,0,0,'retry');assert.deepEqual([c.x,c.z],[0,0]);
 advance(c,dt,0,-.8,'straight');assert.equal(c.phase,'below');const old=[c.x,c.z];
 advance(c,dt,0,-.8,'below');assert.equal(c.phase,'retry');
 advance(c,dt,0,0,'retry');assert.equal(c.phase,'below');assert.deepEqual([c.x,c.z],old);
 advance(c,dt,dir*.75,-.75,'below');assert.equal(c.phase,'charge');assert.equal(Math.sign(c.x-old[0]),dir);
 assert(!c.net(0,0));advance(c,dt,dir,0,'charge');assert.equal(c.phase,'retry');
 advance(c,dt,0,0,'retry');while(!c.canNet)c.tick(dt,0,0);
 assert.equal(c.net(.2,0),false);assert(c.net(0,0));assert(!c.net(0,0));
 advance(c,dt,0,0,'bind');assert.equal(c.phase,'caught');assert.equal(c.retries,3);
});
test('ch731: projected actor marks, fresh replay, reusable pooled weave and cleanup',()=>{
 const scene=new T.Scene(),body=new T.MeshStandardMaterial(),actor=makeSupportingRole('试游黑袍人',{coat:0x123456,cloth:0x111111,trim:0x111111,skin:0xb9a898,hair:0x222222},body,false,false,32);
 scene.add(actor.root);actor.root.position.copy(inBlack);const scale=actor.root.scale.clone(),normalHead=actor.head.children.length;
 for(const aspect of [1280/720,390/810]){
  const g=new FirstClashView(scene,actor,true),c=g.control;
  assert(scene.getObjectByName('一张网 · 交织的144段金丝').isInstancedMesh);
  advance(c,1/30,0,0,'black');advance(c,1/30,0,-1,'straight');advance(c,1/30,.85,-.65,'below');
  while(!c.canNet)c.tick(1/30,0,0);g.render();const shot=g.view(aspect);
  const cam=new T.PerspectiveCamera(shot.fov,aspect,.065,250);cam.position.copy(shot.eye);cam.lookAt(shot.focus);cam.updateMatrixWorld(true);
  for(const p of [inBlack,g.hero]){const im=p.clone().add(new T.Vector3(0,1,0)).project(cam);assert(Math.abs(im.x)<.97&&Math.abs(im.y)<.8)}
  assert(c.net(0,0));advance(c,1/30,0,0,'bind');g.render();assert.equal(c.phase,'caught');assert(g.hero.distanceTo(inBlue)<1e-5);
  let button;clashText(c,true,(_a,_b,last)=>button=last);assert.match(button,/收网/);
  g.dispose();assert.equal(actor.head.children.length,normalHead);assert.deepEqual(actor.root.scale.toArray(),scale.toArray());assert.equal(scene.children.length,1);
 }
});
