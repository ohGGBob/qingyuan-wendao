import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url),m={exports:{}};
const javascript=buildSync({stdin:{contents:'export * as T from "three"; export * from "./src/story/HuanglongYinArm";',
 resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'cjs',platform:'node',write:false});
new Function('module','require',javascript.outputFiles[0].text)(m,req);
const {T,HuanglongYinArm,yinArmGain,yinSleeveZone,yinSleeveExpand,yinSleeveSections}=m.exports;
const q=(stage,elapsed,page=0)=>({stage,elapsed,page});

test('right arm grows only during current chapter-740 charge; only a real cast gives the short unwind',()=>{
 assert.equal(yinArmGain(q('lotusAim',.08),-1,false),0);
 assert.ok(yinArmGain(q('lotusAim',.30),-1,false)>.25);
 assert.equal(yinArmGain(q('lotusAim',.64),-1,false),1);
 assert.equal(yinArmGain(q('lotusCut',0),-1,false),0);
 assert.equal(yinArmGain(q('lotusCut',.12),-1,true),1);
 assert.equal(yinArmGain(q('lotusCut',.25),.0,true),1);
 assert.ok(yinArmGain(q('lotusCut',.31),.06,true)<1);
 assert.equal(yinArmGain(q('lotusCut',.403),.145,true),0);
 assert.equal(yinArmGain(q('lotusCut',.42),0,true),0);
 for(const bad of [q('lotusCut',0,1),q('lotusAimPeak',0),q('lotusPursue',.2),q('lotusCut',NaN),q('lotusCut',Infinity),q('lotusAim',-1)])
  assert.equal(yinArmGain(bad,.032,true),0);
 assert.equal(yinArmGain(q('lotusCut',.032),NaN,true),0);
 assert.equal(yinSleeveZone(-.55),0);
 assert.equal(yinSleeveZone(.01),0);
 assert.ok(yinSleeveSections(-.213).upper>.97);
 assert.ok(yinSleeveSections(-.326).joint>.97);
 assert.ok(yinSleeveSections(-.42).fore>.96);
 assert.ok(yinSleeveExpand(-.326)<.17);
 assert.ok(yinSleeveExpand(-.21)>.29&&yinSleeveExpand(-.432)>.40);
});

function weightedArm(){
 const arm=new T.Bone(),elbow=new T.Bone();arm.add(elbow);elbow.position.y=-.276;
 const g=new T.CylinderGeometry(.065,.064,.58,24,32,true);g.translate(0,-.245,.006);
 const n=g.getAttribute('position').count, i=new T.Uint16BufferAttribute(new Uint16Array(n*4),4),w=new T.Float32BufferAttribute(new Float32Array(n*4),4);
 for(let k=0;k<n;k++){
  const f=T.MathUtils.smoothstep(g.getAttribute('position').getY(k),-.43,-.2);
  i.setXYZW(k,0,1,0,0);w.setXYZW(k,f,1-f,0,0);
 }
 g.setAttribute('skinIndex',i);g.setAttribute('skinWeight',w);
 const sleeve=new T.SkinnedMesh(g,new T.MeshStandardMaterial());
 arm.add(sleeve);sleeve.name='通袖 · 右';arm.updateMatrixWorld();sleeve.bind(new T.Skeleton([arm,elbow]));
 return {arm,elbow,sleeve};
}
const v=()=>new T.Vector3();
test('uses exact right-sleeve skinned transform and keeps two narrow longitudinal lobes with a visible elbow gap, without cuff or pivot changes',()=>{
 const {arm,elbow,sleeve}=weightedArm(),effect=new HuanglongYinArm();
 const original=sleeve.geometry.getAttribute('position'),last=original.array.slice(),rot=elbow.rotation.z;
 effect.show(arm,q('lotusAim',.065),3,-1,false,false);assert.equal(arm.children.length,2);
 effect.show(arm,q('lotusAim',.70),3.66,-1,false,false);assert.equal(arm.children.length,3);
 const layer=arm.getObjectByName('阴魔斩 · 右臂聚阴');assert(layer.visible);
 assert.strictEqual(layer.skeleton,sleeve.skeleton);assert.deepEqual(layer.bindMatrix.toArray(),sleeve.bindMatrix.toArray());
 assert.notStrictEqual(layer.geometry,sleeve.geometry);
 const full=layer.geometry.morphAttributes.position[0],upper=[], elbowRing=[], fore=[], ends=[];
 for(let i=0;i<full.count;i++){
  const a=v().fromBufferAttribute(original,i),b=v().fromBufferAttribute(full,i);
  assert.equal(a.y,b.y);
  const y=a.y;if(y<-.55||y>-.053)ends.push(a.distanceTo(b));
  a.z-=.006;b.z-=.006;const ratio=Math.hypot(b.x,b.z)/Math.hypot(a.x,a.z);
  if(Math.abs(y+.21)<.023)upper.push(ratio);
  if(Math.abs(y+.326)<.014)elbowRing.push(ratio);
  if(Math.abs(y+.43)<.018)fore.push(ratio);
 }
 assert.ok(upper.length>40&&elbowRing.length>23&&fore.length>40);
 assert.ok(Math.min(...upper)>1.25&&Math.max(...upper)<1.34);
 assert.ok(Math.min(...fore)>1.36&&Math.max(...fore)<1.46);
 assert.ok(Math.max(...elbowRing)<1.235);
 assert.equal(Math.max(...ends),0);
 elbow.rotation.z=.94;arm.updateMatrixWorld();
 const ix=300;
 assert.deepEqual(layer.applyBoneTransform(ix,v().fromBufferAttribute(original,ix)).toArray(),
                  sleeve.applyBoneTransform(ix,v().fromBufferAttribute(original,ix)).toArray());
 assert.notEqual(elbow.rotation.z,rot);assert.equal(arm.rotation.z,0);
 assert.deepEqual(original.array,last);
 assert.equal(sleeve.morphTargetInfluences,undefined);
});

test('main sleeve remains intact; effect dims on release, hides on next stage or invalid clock, and disposes just its own draw',()=>{
 const {arm,sleeve}=weightedArm(),effect=new HuanglongYinArm();
 effect.show(arm,q('lotusAim',.7),3.33,-1,false,false);
 const layer=arm.getObjectByName('阴魔斩 · 右臂聚阴');
 const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
 layer.material.onBeforeCompile(shader,undefined);
 assert.equal(shader.uniforms.yinGain.value,1);
 assert.equal(shader.uniforms.yinClock.value,3.33);
 assert.ok(shader.fragmentShader.includes('smoothstep(.148,.267,dot(yinWorld-yinCentre,yinOutward))'));
 assert.ok(shader.fragmentShader.includes('strand0'));
 assert.equal(layer.material.depthWrite,false);
 assert.equal(layer.material.transparent,true);
 effect.show(arm,q('lotusCut',.31),4,.063,true,true);
 assert.equal(layer.morphTargetInfluences[0],shader.uniforms.yinGain.value);
 assert.ok(shader.uniforms.yinGain.value>0&&shader.uniforms.yinGain.value<1);
 assert.equal(shader.uniforms.yinClock.value,0,'reduced static surface still keeps structural silhouette');
 effect.show(arm,q('lotusCut',.41),4.1,.16,true,false);assert.equal(layer.visible,false);
 effect.show(arm,q('lotusAimPeak',1),5,0,true,false);assert.equal(layer.visible,false);
 effect.show(arm,q('lotusAim',.7),NaN,-1,false,false);assert.equal(layer.visible,false);
 effect.show(arm,q('lotusAim',.7),5.7,-1,false,false);assert.equal(layer.visible,true);
 effect.hide();assert.equal(layer.visible,false);assert.equal(layer.morphTargetInfluences[0],0);
 let disposals=0;
 layer.geometry.addEventListener('dispose',()=>disposals++);
 layer.material.addEventListener('dispose',()=>disposals++);
 sleeve.geometry.addEventListener('dispose',()=>assert.fail('released original sleeve'));
 effect.dispose();effect.dispose();assert.equal(disposals,2);
 assert.equal(sleeve.parent,arm);assert.equal(layer.parent,null);
 effect.show(arm,q('lotusAim',.7),6,-1,false,false);assert.equal(arm.children.length,2);
});

test('three short seams stay on right arm segments, never wrap around the cuff, and detach with the overlay',()=>{
 const {arm,elbow}=weightedArm(),chest=new T.Bone(),hand=new T.Bone();
 chest.add(arm);arm.position.set(.2,.438,0);
 elbow.name='右肘';elbow.rotation.z=.81;
 hand.name='右腕';hand.position.y=-.30;elbow.add(hand);
 chest.updateMatrixWorld(true);
 const camera=new T.PerspectiveCamera();camera.position.set(.8,.50,2.3);
 const effect=new HuanglongYinArm();
 effect.show(arm,q('lotusAim',.7),2.55,-1,false,false,camera);
 const m=arm.getObjectByName('阴魔斩 · 顺臂暗红细丝');
 assert.ok(m?.visible);
 const g=m.geometry,alpha=g.getAttribute('strandAlpha'),p=g.getAttribute('position');
 assert.equal(p.count,90);assert.equal(g.index.count,252);
 const wrist=hand.getWorldPosition(v()),center=v(),world=arm.matrixWorld;
 for(let i=0;i<p.count;i++){
  center.fromBufferAttribute(p,i).applyMatrix4(world);
  assert.ok(center.distanceTo(wrist)>.07);
  if((i%30)<2||(i%30)>=28)assert.ok(alpha.getX(i)<1e-9,'strand ends taper out instead of joining a ring');
 }
 assert.ok(Math.max(...alpha.array)>.39);
 const armDepth=arm.position.x;
 effect.show(arm,q('lotusCut',.40),3,.17,true,false,camera);
 assert.equal(m.visible,false);
 assert.equal(arm.position.x,armDepth);
 effect.show(arm,q('lotusAim',.7),2.55,-1,false,true,camera);
 const a=p.array.slice();
 effect.show(arm,q('lotusAim',.7),5.55,-1,false,true,camera);
 assert.deepEqual(p.array,a,'reduced motion freezes seam drift');
 let deleted=0;g.addEventListener('dispose',()=>deleted++);
 effect.dispose();assert.equal(m.parent,null);assert.equal(deleted,1);
});
