import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const mod={exports:{}};
const {outputFiles}=buildSync({stdin:{contents:"export {CameraController} from './src/engine/CameraController';export {Vector3} from 'three'",resolveDir:process.cwd()},write:false,bundle:true,format:'cjs',platform:'node'});
new Function('module','require',outputFiles[0].text)(mod,createRequire(import.meta.url));
const {CameraController,Vector3}=mod.exports;
globalThis.innerWidth=960;globalThis.innerHeight=540;
function run(protect,{locked=false,rival=true,reduced=false,aspect=16/9,move=true}={}){
 globalThis.matchMedia=()=>({matches:reduced});
 const ctl=new CameraController({ground:()=>0,terrain:()=>0,colliders:[]});ctl.setAspect(aspect);ctl.pitch=0;
 const p={position:new Vector3(),velocity:new Vector3(),mode:'ground',yaw:0};
 const foe={position:new Vector3(0,0,-2.3),kind:'melee'};
 return Array.from({length:100},(_,i)=>{
   const speed=move&&i>32&&i<61?6.75:0;
   p.velocity.z=speed;p.position.z+=speed/60;
   ctl.sparring(rival?foe.position:null,protect);ctl.update(1/60,p,locked?foe:null,0,null,i/60,i===0);
   ctl.camera.updateMatrixWorld(true);
   return {foot:p.position.clone().project(ctl.camera).y,rotation:ctl.camera.quaternion.toArray(),eye:ctl.camera.position.toArray(),orbit:[ctl.yaw,ctl.pitch,ctl.camera.fov]};
 });
}
test('Only the display pitch can change when a retreat crowds the lower edge in the core drill',()=>{
 const a=run(false),b=run(true);
 const changed=a.map((v,i)=>Math.abs(v.foot-b[i].foot)>1e-8);
 assert(changed.some(Boolean));assert(changed.some(k=>!k));
 a.forEach((v,i)=>{assert.deepEqual(v.eye,b[i].eye);assert.deepEqual(v.orbit,b[i].orbit);
  if(changed[i]){assert(v.foot<-.76);assert(b[i].foot>v.foot);assert(i>32&&i<61);}
 });
});
test('No camera change for lock, portrait, reduced motion, no rival, or no approach',()=>{
 for(const opts of [{locked:true},{aspect:390/810},{reduced:true},{rival:false},{move:false}])assert.deepEqual(run(true,opts),run(false,opts));
});
