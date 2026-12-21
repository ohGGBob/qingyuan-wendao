import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url),m={exports:{}};
const out=buildSync({stdin:{contents:'export * as T from "three";export * from "./src/story/HuanglongMoonGuardRibbon";export {VioletNet} from "./src/story/HuanglongLampClashScene";',resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'cjs',platform:'node',write:false});
new Function('module','require',out.outputFiles[0].text)(m,req);
const {T,VioletNet,guardSpan,guardStages,HuanglongMoonGuardRibbon}=m.exports;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=(t,stage='lotusSiphon',page=0)=>({stage,page,elapsed:t,clock:4+t});
const target=V(2.92,-.16,.91),w=V();
function fixture(aspect){
 const root=new T.Group(),native=new VioletNet(root,false),ribbon=new HuanglongMoonGuardRibbon(root);
 const c=new T.PerspectiveCamera(49,aspect,.12,100);c.position.set(4.8,4.4,7.8);c.lookAt(1.67,1.38,.4);c.updateMatrixWorld();
 const pin=(u,a,o)=>native.on(w,u,a,1,0,o);
 const bud=V(.64,1.57,.20);return{root,native,ribbon,c,pin,bud};
}

test('only the original guard chapter records movement; same-key defense requires real leftward travel',()=>{
 assert.deepEqual(guardSpan(q(1.2),-1.9),{open:0,left:1});
 assert.deepEqual(guardSpan(q(2.0),1.9),{open:1,left:0});
 assert.deepEqual(guardSpan(q(2.0),-1.9),{open:1,left:1});
 for(const bad of [q(-1),q(NaN),q(Infinity),q(2,'lotusSiphon',2),q(2,'lotusSilent'),q(2,'lotusParry')])
  assert.deepEqual(guardSpan(bad,-1.9),{open:0,left:0});
 assert.equal(guardStages('lotusWicker'),true);assert.equal(guardStages('lotusBreachTop'),true);
 assert.equal(guardSpan(q(1.95),NaN).left,0);
});
for(const aspect of [1.778,.4815])test('wrong side to correct side in a real camera moves actual cords onto the intervening line, with no hit: '+aspect,()=>{
 const {native,ribbon,c,pin,bud}=fixture(aspect);
 native.draw(w,1,0,4);
 const before=native.mesh.geometry.getAttribute('position').array.slice();
 let p=ribbon.draw(q(2.02),1.9,w,target,bud,pin,c),cold=ribbon.center.clone();
 assert.equal(p.visible,true);assert.equal(p.shelters,false);assert.equal(p.intercept,false);
 p=ribbon.draw(q(2.05),-1.9,w,target,bud,pin,c);
 assert.equal(p.visible,true);assert.equal(p.shelters,true);assert.equal(p.intercept,true);
 assert.ok(cold.distanceTo(ribbon.center)>.78);
 assert.ok(p.faceGap>.67&&ribbon.center.distanceTo(target)>.50);
 const mesh=ribbon.mesh,attr=mesh.geometry.getAttribute('position'),counts=mesh.geometry.drawRange.count;
 assert.equal(counts,580);assert.equal(attr.count,580);
 const limb=ribbon.center.clone().sub(ribbon.stop);
 assert.ok(limb.length()>.26&&limb.length()<.31,'green light and net remain visibly apart at the end');
 assert.deepEqual(native.mesh.geometry.getAttribute('position').array,before,'do not pull the whole violet cage away');
 const anchor=ribbon.mesh.geometry.getAttribute('position');
 const edge=V().fromBufferAttribute(anchor,484);
 const theta=Math.atan2(target.z,target.x),want=pin(.419,theta-.27,V());
 assert.ok(edge.distanceTo(want)<.002,'fresh extension actually begins on the old dome mesh');
 const stage2=ribbon.draw(q(.3,'lotusWicker'),0,w,target,ribbon.stop.clone(),pin,c);
 assert.ok(stage2.shelters);
 c.lookAt(-20,-3,0);c.updateMatrixWorld();
 const stage3=ribbon.draw(q(.3,'lotusBreachTop'),0,w,target,ribbon.stop.clone(),pin,c);
 assert.equal(stage3.shelters,false,'camera receipt is required, not just an elapsed flag');
 ribbon.draw(q(4,'lotusParry'),-1.9,w,target,bud,pin,c);
 assert.equal(mesh.visible,false);assert.equal(ribbon.proof.active,false);
});
