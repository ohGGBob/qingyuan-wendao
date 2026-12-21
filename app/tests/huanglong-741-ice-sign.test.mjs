import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url),m={exports:{}};
const out=buildSync({stdin:{contents:'export * as T from "three";export * from "./src/story/HuanglongIceSign";export * from "./src/story/HuanglongLePalms";',resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'cjs',write:false});
new Function('module','require',out.outputFiles[0].text)(m,req);
const {T,HuanglongIceSign,icePointAmount,LePalm}=m.exports;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=(t,stage='lotusSweep',page=0,start=16)=>({stage,page,elapsed:t,clock:start+t});
const target=v(2,0,0),hand={tip:v(.082),wrist:v(),amount:.92};

test('the free index rises, holds briefly, then returns only within lotusSweep',()=>{
 assert.equal(icePointAmount(q(.02)),0);
 assert.ok(icePointAmount(q(.15))>.4&&icePointAmount(q(.15))<.9);
 assert.equal(icePointAmount(q(.29)),1);
 assert.equal(icePointAmount(q(.60)),1);
 assert.ok(icePointAmount(q(.80))<.7&&icePointAmount(q(.80))>0);
 for(const bad of [q(.94),q(-.01),q(NaN),q(.28,'lotusLamp'),q(.26,'lotusShards'),q(.3,'lotusSweep',1)])
  assert.equal(icePointAmount(bad),0);
});

test('observed free hand is aimed and complete before the already-suspended ice can emit a new white point',()=>{
 const a=new HuanglongIceSign();
 for(const [t,h,g] of [[.06,{...hand,amount:.1},target],[.12,{...hand,tip:v(.001)},target],[.18,{...hand,tip:v(-.083)},target],
   [.20,{...hand,tip:v(.0,.075,0)},target],[.22,{...hand,tip:v(NaN,0,0)},target],[.235,hand,v(Infinity,0,0)]]){
  a.sample(q(t),h,g);assert.equal(a.signedAt,-1);assert.equal(a.glow(q(t),.014),0);
 }
 a.sample(q(.26),hand,target);assert.equal(a.signedAt,.26);
 assert.equal(a.glow(q(.26),.011),0);assert.equal(a.glow(q(.27),.019),0);
 assert.ok(a.glow(q(.37),.038)>0);assert.ok(a.glow(q(.37),.014)>a.glow(q(.37),.039));
 assert.equal(a.glow(q(.54),.04),1);
 a.sample(q(.42),hand,target);assert.equal(a.signedAt,.26,'hold does not restart the response');
 a.sample(q(.08,'lotusReturn'),hand,target);assert.equal(a.signedAt,-1);assert.equal(a.glow(q(.51,'lotusReturn'),0),0);
 a.sample(q(.10,'lotusSweep',0,28),undefined,target);assert.equal(a.glow(q(.12,'lotusSweep',0,28),.01),0);
});

test('missing or stale visual samples degrade neutrally instead of stopping the original F8 progression',()=>{
 const a=new HuanglongIceSign();
 a.sample(q(.20),hand,target);assert.equal(a.signedAt,.20);
 a.sample(q(.10),undefined,target);assert.equal(a.signedAt,-1,'replay backward cannot retain the old release');
 assert.equal(a.glow(q(.51,'lotusSweep',0,3),0),0);
 a.sample(q(.42),undefined,target);assert.equal(a.glow(q(.42),0),0);
 a.sample(q(.68),undefined,target);assert.equal(a.signedAt,-1);
 assert.equal(a.glow(q(.68),0),1,'absent old hand uses the original read path after the gesture window');
});

for(const compact of [false,true])test('native skin extends only the existing free index and the lamp hand stays on the same socket: '+compact,()=>{
 const actor=new T.Group(),free=new T.Group(),lamp=new T.Group(),m=new T.MeshStandardMaterial({vertexColors:true}),ink=new T.Color('#cead88');
 actor.add(free,lamp);free.position.set(-.27,1.24,.14);lamp.position.set(.27,1.26,.14);free.rotation.z=-.43;
 const f=new LePalm(free,-1,m,ink,compact),l=new LePalm(lamp,1,m,ink,compact);
 f.pose('lotusSweep',0,.24);l.pose('lotusSweep',0,.24);
 const lampPos=l.mesh.position.toArray(),lampRot=l.mesh.quaternion.toArray();
 const tip=v(),wrist=v(),goal=v(-3,1.28,3);
 assert.equal(l.point(goal,1,tip,wrist),false);
 assert.notEqual(f.mesh.geometry.morphAttributes.position[2],undefined);
 assert.equal(f.point(goal,1,tip,wrist),true);
 assert.equal(f.mesh.morphTargetInfluences[2],1);
 assert.ok(tip.distanceTo(wrist)>.071&&tip.distanceTo(wrist)<.098);
 assert.ok(tip.clone().sub(wrist).normalize().dot(goal.clone().sub(tip).normalize())>.85);
 assert.deepEqual(l.mesh.position.toArray(),lampPos);assert.deepEqual(l.mesh.quaternion.toArray(),lampRot);
 f.pose('lotusReturn',0,.4);assert.equal(f.mesh.morphTargetInfluences[2],0);
 assert.equal(l.mesh.morphTargetInfluences.length,2);
 for(const a of [f,l])a.mesh.geometry.dispose();m.dispose();
});
