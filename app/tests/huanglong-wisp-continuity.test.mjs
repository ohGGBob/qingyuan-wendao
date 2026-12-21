import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const m={exports:{}};
new Function('module','require',buildSync({stdin:{contents:'export * from "./src/story/HuanglongWispCapture";export * from "./src/story/HuanglongWisp";export * from "./src/story/HuanglongLegacyView";export * as T from "three";',loader:'ts',resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text)(m,createRequire(import.meta.url));
const {capturedWisp,HuanglongWisp,legacyView,T}=m.exports;
const v=(...xs)=>new T.Vector3(...xs);
const source=()=>{
 const hall=new T.Group(),branch=new T.Group(),core=new T.Mesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial());
 hall.position.set(.24,24.1,13.7);branch.position.y=.25;branch.rotation.y=-.24;
 core.name='被困元婴 · 暗影';core.position.set(-.14,1.08,-.12);core.rotation.set(.21,.5,.4);core.scale.set(.062,.104,.058);
 hall.add(branch);branch.add(core);
 return {hall,branch,core};
};
const direct=(clock)=>({stamp:clock,stopped:true});
test('chapter 735 joins the last real pinned chapter 734 soul, and ignores expired, hidden or unrelated meshes',()=>{
 const {hall,branch,core}=source();assert.equal(capturedWisp(hall,undefined,99),undefined);
 assert.equal(capturedWisp(hall,direct(98.918),99),undefined);
 assert.equal(capturedWisp(hall,direct(99.01),99),undefined);
 assert.equal(capturedWisp(hall,{stamp:99,stopped:false},99),undefined);
 assert.equal(capturedWisp(hall,direct(NaN),99),undefined);
 branch.visible=false;assert.equal(capturedWisp(hall,direct(99),99),undefined);branch.visible=true;
 core.visible=false;assert.equal(capturedWisp(hall,direct(99),99),undefined);core.visible=true;
 hall.visible=false;assert.equal(capturedWisp(hall,direct(99),99),undefined);hall.visible=true;
 const receipt=capturedWisp(hall,direct(99),99);
 assert(receipt.position.distanceTo(core.getWorldPosition(v()))<1e-9);
 assert(receipt.scale.distanceTo(core.getWorldScale(v()))<1e-9);
 assert(receipt.rotation.angleTo(core.getWorldQuaternion(new T.Quaternion()))<.000001);
 hall.position.z+=12;assert(receipt.position.distanceTo(core.getWorldPosition(v()))>11.99);
});
for(const reduced of [false,true])test('same pinned core before smoke; cameras and object scan preserved, reduced '+reduced,()=>{
 const {hall}=source(),receipt=capturedWisp(hall,direct(99),99),stage=new T.Group(),wisp=new HuanglongWisp(stage,reduced,false,receipt);
 const core=stage.getObjectByName('接前一帧 · 同一缕被困元婴'),smoke=stage.getObjectByName('青烟'),shape=stage.getObjectByName('墨青灵迹'),sparks=stage.getObjectByName('金芒'),scan=stage.getObjectByName('一缕清风'),hand=v(.13,25.3,19.44);
 wisp.update(0,-1,hand,100);assert(core.visible&&wisp.lit&&!shape.visible&&!wisp.smoke);
 assert(core.position.distanceTo(receipt.position)<1e-12&&sparks.position.equals(core.position));
 assert(core.scale.distanceTo(receipt.scale)<1e-12);
 const u=sparks.material.uniforms;assert.equal(u.joined.value,1);
 wisp.update(.34,-1,hand,100.34);assert(core.visible&&wisp.lit&&!wisp.smoke&&core.scale.length()<receipt.scale.length());
 wisp.update(.74,-1,hand,100.74);assert(wisp.smoke&&!core.visible&&smoke.position.equals(receipt.position)&&!wisp.lit);
 wisp.update(2.18,-1,hand,102.18);assert(wisp.clear&&!wisp.root.visible);
 wisp.update(4,.34,hand,105);assert(wisp.ripple&&scan.position.equals(hand)&&!smoke.visible&&!core.visible);
 const q=(stage,t)=>({stage,page:0,elapsed:t,clock:120+t});
 for(const asp of [16/9,390/810,320/568]){
  const shot=legacyView(q('wisp',.4),asp,reduced,receipt.position);
  const camera=new T.PerspectiveCamera(shot.fov,asp,.03,200);camera.position.copy(shot.eye);camera.lookAt(shot.focus);camera.updateMatrixWorld(true);
  const pin=receipt.position.clone().project(camera);assert(Math.abs(pin.x)<.3&&Math.abs(pin.y)<.3&&Math.abs(pin.z)<1);
  for(const [stage,t] of [['wisp',2.44],['lift',.9],['verify',.65],['handback',.7],['leave',4.75]])
   assert.deepEqual(legacyView(q(stage,t),asp,reduced,receipt.position),legacyView(q(stage,t),asp,reduced));
 }
 wisp.dispose();assert(!stage.children.length&&!wisp.lit&&!wisp.ripple);
});
