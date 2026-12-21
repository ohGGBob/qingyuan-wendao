import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url),m={exports:{}};
const code=buildSync({stdin:{contents:[
 'export * as T from "three";','export * from "./src/story/HuanglongLotusTrial";',
 'export * from "./src/story/HuanglongLotusAim";','export * from "./src/world/HuanglongJadeReturn";',
 'export * from "./src/world/HuanglongWindBasin";','export * from "./src/world/HuanglongBreach";'
].join(''),resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'cjs',platform:'node',write:false});
new Function('module','require',code.outputFiles[0].text)(m,req);
const {T,wristForeground,jadeReturn,windBasinWeight,BREACH_Z,BREACH_RADIUS,lotusAnchors}=m.exports,
 V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=(elapsed,stage='lotusCut',page=0)=>({stage,page,elapsed}),
 out=()=>({subject:V(),subjectRadius:1.25,firstWristDepthOnly:true}),release={hero:lotusAnchors.han.clone(),source:lotusAnchors.han.clone().add(V(-.35,1.41,.23))};
test('only the existing 0.42-second wrist shot after physical aiming and full wind clearance can receive the feather',()=>{
 const ref=out();
 for(const stage of ['lotusAim','lotusAimPeak','lotusLead','lotusPress','lotusMoonEdge','lotusScholarTrace','other'])
  assert.equal(wristForeground(q(.16,stage),true,release,ref),undefined);
 for(const t of [-1,NaN,Infinity,.42,.42001,1.1,5])assert.equal(wristForeground(q(t),true,release,ref),undefined);
 assert.equal(wristForeground(q(.2,'lotusCut',1),true,release,ref),undefined);
 assert.equal(wristForeground(q(.1),false,release,ref),undefined);
 assert.equal(wristForeground(q(.1),true,undefined,ref),undefined);
 assert.equal(wristForeground(q(.1),true,{hero:V(NaN,0,2),source:V()},ref),undefined);
 assert.equal(wristForeground(q(.1),true,{hero:V(),source:V(2,Infinity,0)},ref),undefined);
 for(const t of [0,.16,.40,.41999]){
  assert.equal(wristForeground(q(t),true,release,ref),ref,'no per-frame subject allocation');
  assert.equal(ref.subjectRadius,1.25,'renderer minimum; cannot remove a wide battlefield volume');
  assert.ok(ref.subject.distanceTo(release.hero.clone().add(V(0,1.22,0)))<.142);
  assert.ok(windBasinWeight(ref.subject,1)>.5);
 }
});
for(const compact of [false,true])for(const reduced of [false,true])test('real fog shader keeps the six holes, other views, spell clock and fog optics intact: '+[compact,reduced],()=>{
 const root=new T.Group(),texture=new T.Texture(),effect=jadeReturn(root,texture,reduced,compact),lens=out();
 const radii=Array.from({length:6},()=>BREACH_RADIUS),q0=q(.16),time=4.27,night=.2;
 const standard={view:'wind',wind:{power:1},breaches:radii,age:q0.elapsed};
 function take(cue,inward=true,density=1){
  effect.update(time,density,inward,night,cue);
  const m=effect.bank.material,u=m.uniforms,reads={};
  for(const [k,v] of Object.entries(u))if(k!=='actorLit'){
   const x=v.value; reads[k]=x?.isTexture?x.uuid:x?.toArray?x.toArray():ArrayBuffer.isView(x)?Array.from(x):Array.isArray(x)?x.map(y=>y?.toArray?.()??y):x;
  }
  return {lit:u.actorLit.value.toArray(),reads,visible:root.children.filter(x=>x.visible).map(x=>x.name),material:m.uuid};
 }
 const before=take(standard),stock=root.children.find(o=>o.visible);
 const after=take({...standard,...wristForeground(q0,true,release,lens)});
 assert.deepEqual(before.lit,[0,0,0,0]);assert.equal(after.lit[3],1.25);
 assert.deepEqual(before.reads,after.reads);assert.deepEqual(before.visible,['前山 · 六处局部透雾']);
 assert.deepEqual(after.visible,['前山 · 起腕近身深度']);assert.equal(before.material,after.material);
 const wrist=root.children.find(o=>o.visible);
 assert.strictEqual(wrist.material.uniforms.currents,stock.material.uniforms.currents);
 assert.strictEqual(wrist.material.uniforms.wristDepth,stock.material.uniforms.actorLit);
 assert.deepEqual(wrist.material.uniforms.actorLit.value.toArray(),[0,0,0,0],'no background aperture');
 assert.equal(wrist.material.fragmentShader,stock.material.fragmentShader,'identical fog optics');
 assert.deepEqual(wrist.material.defines,stock.material.defines,'identical compact quality cap and hole calculations');
 assert.equal(wrist.material.depthTest,true);assert.equal(wrist.material.depthWrite,false);
 assert.equal(wrist.geometry.attributes.position.count,73);
 assert.equal(wrist.geometry.index.count,360);
 assert.deepEqual(take({...standard,subject:lens.subject,subjectRadius:lens.subjectRadius}).visible,before.visible,'all other valid pursuit portraits retain original tint');
 assert.strictEqual(root.children.find(o=>o.visible),stock,'same stock draw identity');
 const again=take({...standard,...lens});assert.deepEqual(again.visible,after.visible);
 assert.strictEqual(root.children.find(o=>o.visible),wrist,'no new object allocated on subsequent frames');
 assert.equal(after.reads.windPower,1);assert.deepEqual(after.reads.cut,radii.map(Math.fround));assert.equal(after.reads.cut.length,BREACH_Z.length);
 assert.deepEqual(take({...standard,...wristForeground(q(.42),true,release,lens)}),before);
 // Even if a future caller supplies the close subject at the wrong time, the existing
 // renderer must ignore it outside the wind-clear basin or in the unopened fog.
 for(const cue of [{...standard,view:'outside'},{...standard,wind:{power:.9}},{...standard,wind:undefined}]){
  assert.deepEqual(take({...cue,...lens}).lit,[0,0,0,0]);
 }
 assert.deepEqual(take({...standard,...lens,subject:V(92,44,31)}).lit,[0,0,0,0]);
 let freed=0;for(const x of [wrist.geometry,wrist.material,stock.geometry,stock.material])
  x.addEventListener('dispose',()=>++freed);
 effect.dispose();assert.equal(freed,4);assert.equal(root.children.length,0);texture.dispose();
});
