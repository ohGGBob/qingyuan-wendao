import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';

const req=createRequire(import.meta.url),mod={exports:{}};
const src=buildSync({stdin:{contents:[
 'export * as T from "three";','export * from "./src/story/HuanglongLotusView";',
 'export * from "./src/story/HuanglongLotusFx";','export * from "./src/story/HuanglongLotusAim";'
].join(''),resolveDir:process.cwd(),loader:'ts'},platform:'node',format:'cjs',bundle:true,write:false});
new Function('module','require',src.outputFiles[0].text)(mod,req);
const {T,lotusView,HuanglongLotusFx,lotusAnchors}=mod.exports,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const points=(x=0)=>{
 const {han,le,wind,insects}=lotusAnchors;
 return {hero:han.clone().add(V(0,0,x)),woman:le,wind,palm:han.clone().add(V(-.48,1.35,x+.03)),
   pearl:le.clone().add(V(0,2.05,0)),oldVeil:le.clone().add(V(0,1.34,0)),peakTop:V(),insects};
};
const q=(elapsed)=>({stage:'lotusCut',page:0,elapsed});
function camAt(props,aspect,reduced,t){
 const a=lotusView(q(t),aspect,reduced,props),camera=new T.PerspectiveCamera(a.fov,aspect,.045,500);
 camera.position.copy(a.eye);camera.lookAt(a.focus);camera.updateMatrixWorld(true);return {camera,a};
}
const uv=(p,c)=>{const z=p.clone().project(c);return [(1+z.x)/2,(1-z.y)/2,z.z]};
for(const [name,aspect] of [['desktop',16/9],['square',1],['portrait',390/810],['short-phone',320/740],['ultra-narrow',.33]]){
 for(const reduced of [true,false])test(name+', reduced '+reduced+': actual caught blade, living lotus and both ends of Le read together',()=>{
  for(const drift of [-.45,.45]){
   const p=points(drift),g=new T.Group(),art=new HuanglongLotusFx(g,reduced,aspect<1);
   const fx=art.update({mode:'crescent',age:2.2,clock:7.2,lotus:p.oldVeil.clone().add(V(0,1.22,0)),
      veil:p.oldVeil,radius:2.16,breathFrom:p.woman.clone().add(V(.03,1.52,.12)),breathAge:1.9,
      hand:p.palm,crescentAge:2.08,aim:p.oldVeil.clone().add(V(0,-.09,drift))});
   assert.ok(fx.lotus&&fx.released&&fx.entered&&fx.slowed&&fx.caught,'real lotus physics and shader mesh must participate');
   g.updateMatrixWorld(true);
   const {camera}=camAt(p,aspect,reduced,2.2),blade=g.getObjectByName('阴魔斩 · 可追溯月尖');
   assert.ok(blade?.visible);
   const pos=blade.geometry.getAttribute('position'),b=[];
   for(let i=0;i<pos.count;i++)b.push(uv(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(blade.matrixWorld),camera));
   const x0=Math.min(...b.map(p=>p[0])),x1=Math.max(...b.map(p=>p[0]));
   const y0=Math.min(...b.map(p=>p[1])),y1=Math.max(...b.map(p=>p[1]));
   const foot=uv(p.woman,camera),head=uv(p.woman.clone().add(V(0,1.82,0)),camera);
   const flower=uv(art.lotusPoint(V()),camera),chest=uv(p.woman.clone().add(V(0,1.2,0)),camera);
   assert.ok(head[1]>.23&&foot[1]<.78&&head[1]<foot[1],'actor fits above bottom controls');
   assert.ok(foot[1]-head[1]>(aspect>1.5?.30:aspect<.36?.15:.195),'do not turn the receiver into a distant marker');
   assert.ok(flower[0]>.03&&flower[0]<.97&&flower[1]>.06&&flower[1]<head[1],'living flower must fit distinctly above the receiver');
   assert.ok(x0>.04&&x1<.93&&y0>.12&&y1<.77,'entire moving blade stays within physical viewport, not only its center');
   assert.ok(x1<chest[0]-.022,'red blade cannot cover Le');
   assert.ok(y1-y0>(aspect>1.5?.135:aspect<.36?.065:.079),'real caught blade must subtend a readable height');
   art.dispose();
  }
 });
}
test('the launch still establishes Han’s palm before the approach and reduced motion holds still on the catch',()=>{
 for(const aspect of [16/9,4/3,390/810,.33])for(const reduced of [true,false]){
  const p=points(),early=camAt(p,aspect,reduced,.23),settled=camAt(p,aspect,reduced,1.1),held=camAt(p,aspect,reduced,20);
  assert.equal(early.a.shot,'huanglong-lotus-right-arm');assert.equal(settled.a.shot,'huanglong-lotus-crescent-enters');
  const [x,y,z]=uv(p.palm,early.camera);assert.ok(x>.06&&x<.94&&y>.10&&y<.85&&Math.abs(z)<1,'wrist cannot be thrown off-screen');
  assert.deepEqual(settled.a,held.a,'no FOV breathing after the catch');
  if(reduced){
   assert.deepEqual(camAt(p,aspect,true,.48).a,camAt(p,aspect,true,.62).a,'no animated approach');
   assert.deepEqual(camAt(p,aspect,true,.69).a,settled.a,'one clean cut, not a travelling lens');
  }
 }
});
