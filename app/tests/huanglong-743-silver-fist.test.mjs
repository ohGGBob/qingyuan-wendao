import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url),m={exports:{}};
const out=buildSync({stdin:{contents:'export * as T from "three";export * from "./src/story/HuanglongSilverFist743";export {spectralGrip} from "./src/story/HuanglongPursuitArt";',resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'cjs',platform:'node',write:false});
new Function('module','require',out.outputFiles[0].text)(m,req);
const {T,silverFistBeat,silverFistPose,equipSilverFist,spectralGrip,HuanglongSilverFistCue,shadowStrikeAt}=m.exports;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),p=(t,n=1)=>silverFistBeat('lotusMoonRescue',t,n);

test('no new hand motion before the net, no strike in later playable X, and golden retreat decays only at contact',()=>{
 for(const bad of [p(1.6),p(1.96,0),p(Infinity),p(NaN),p(2.41),silverFistBeat('lotusMoonEdge',2.05,1),silverFistBeat('lotusScholarReturn',2.05,1)])
  assert.deepEqual(bad,{closed:0,push:0,travel:0,glint:0,trail:0,burst:0});
 assert(p(1.79).trail>.3&&p(1.79).closed===0);
 assert(p(1.965).closed>.99&&p(1.965).glint===0);
 assert(p(2.032).glint>.8&&p(2.032).travel<.89);
 assert.equal(p(shadowStrikeAt).travel,1);
 assert(p(2.092).burst>.8&&p(2.092).trail>0);
 assert.equal(p(2.18).trail,0);
});

test('real spectral mesh flexes and thrusts only the captured hand while keeping palm pivot/other hand intact',()=>{
 const grip=spectralGrip(),other=spectralGrip(),pos=grip.geometry.getAttribute('position'),base=pos.array.slice();
 equipSilverFist(grip);
 assert.equal(other.geometry.morphAttributes.position,undefined);
 const fist=grip.geometry.morphAttributes.position[0];let held=0,closed=0;
 for(let i=0;i<pos.count;i++){
  const a=V().fromBufferAttribute(pos,i),b=V().fromBufferAttribute(fist,i);
  if(a.y<-.72&&a.z>.3&&a.distanceTo(b)>.19)closed++;
  if(a.y>-.08&&Math.abs(a.x)<.5){assert(a.distanceToSquared(b)<1e-11);held++}
 }
 assert.ok(held>100&&closed>120);
 assert.deepEqual(base,pos.array);
 silverFistPose(grip,V(1,0,0),p(2.02));assert(grip.position.x>.13&&grip.morphTargetInfluences[0]>.98);
 grip.position.set(1,0,0);
 silverFistPose(grip,V(1,0,0),silverFistBeat('lotusMoonEdge',.61,1));
 assert.equal(grip.position.x,1);assert.equal(grip.morphTargetInfluences[0],0);
 assert.deepEqual(other.position.toArray(),[0,0,0]);
});

for(const a of [1.778,.4815])test('underscored chronology on the real Three camera: '+a,()=>{
 const glow=new HuanglongSilverFistCue(),g=spectralGrip();g.visible=true;g.position.set(-2.4,1.7,0);
 const point=V(1.63,1.2,0),cam=new T.PerspectiveCamera(67,a,.10,100);
 cam.position.set(0,3,9.7);cam.lookAt(0,1.45,0);cam.updateMatrixWorld(true);
 const rays=[],fx={ray(...args){rays.push(args)},point(){},ring(){}};
 const f=glow.draw(p(1.967),1.967,g,point,cam,fx,false);
 assert(f.fist&&!f.light&&!f.contact&&f.yellow);
 const glint=glow.draw(p(2.012),2.012,g,point,cam,fx,false);
 assert(glint.light&&!glint.contact&&glint.gap>.047&&glint.screenGap>.055);
 const hit=glow.draw(p(2.077),2.077,g,point,cam,fx,false);
 assert(hit.contact&&hit.light&&hit.gap<.047);
 assert.ok(hit.lightPoint.distanceTo(point)<.02);
 const after=glow.draw(p(2.139),2.139,g,point,cam,fx,false);
 assert(after.cutOff&&!after.yellow);
 for(const [aa,b] of rays)assert(aa.distanceTo(b)<1.10,'do not add an extended beam from hand to actor');
 const gone=glow.draw(p(2.42),2.42,g,point,cam,fx,false);
 assert(!gone.fist&&!gone.contact&&!gone.light&&!gone.yellow);
});
