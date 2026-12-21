import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const m={exports:{}};
new Function('module','require',buildSync({stdin:{contents:'export * from "./src/story/HuanglongSerpent";export * from "./src/story/HuanglongVenomBreach";export * from "./src/story/HuanglongIceRules";export * as T from "three";',resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'cjs',platform:'node',write:false}).outputFiles[0].text)(m,createRequire(import.meta.url));
const {T,HuanglongSerpent,HuanglongVenomBreach,venomAt,stainPoint,IceControl,iceAt}=m.exports;
for(const [dt,compact] of [[1/60,false],[1/30,true],[.08,true]]){
 test('actual first liquid must reach the silver leaf, then actual claw contacts stained patch '+dt,()=>{
  const scene=new T.Group(),snake=new HuanglongSerpent(scene,false,compact),venom=new HuanglongVenomBreach(scene,false,compact);
  const mouth=new T.Vector3(),tip=new T.Vector3();const seen={};let bloom=0;
  const capture=(n,t)=>seen[n]??=t;
  for(let t=.57;t<=4.75+.081;t+=dt){
   snake.update(3,1,t+40);snake.clash(t,0,false);snake.tongue(mouth);snake.tearingNail(tip);
   const f=venom.proof,opened=venom.update(t,mouth,tip,snake.shapeVisible);
   if(f.airborne){capture('spit',t);assert(f.head.z>=stainPoint.z-.001);assert(f.mouth.equals(mouth))}
   if(f.stained){capture('stain',t);assert(t>=venomAt.hit);assert(venom.root.getObjectByName('银幕 · 紫黑浸痕').visible||t<1.55||t>2.70)}
   if(f.struck){capture('nail',t);assert(f.nail.equals(tip))}
   if(opened>.01){capture('tear',t);assert(f.struck&&f.stained)}
   if(t<venomAt.hit)assert.equal(opened,0);
   if(t>2.48&&t<3.78)bloom=Math.max(bloom,opened);
  }
  assert(Object.values(seen).length===4);assert(seen.spit<seen.stain&&seen.stain<seen.nail&&seen.nail<seen.tear);
  assert(bloom>.93);assert(venom.proof.gap===0);
  venom.hide();assert.equal(venom.update(2.49,new T.Vector3(-.2,25.5,13.9),stainPoint,true),0,'an off-wall shot cannot open a hole either');
  venom.hide();assert.equal(venom.update(2.49,new T.Vector3(-.2,25.5,16.9),new T.Vector3(1.7,26.7,14.12),true),0,'no physically contacting nail within the black spot');
  assert.equal(venom.update(2.55,stainPoint,stainPoint,false),0,'invisible creature never leaves an impact');
  assert(!venom.root.visible);venom.dispose();snake.dispose();assert.equal(scene.children.length,0);
 });
}
test('first poison and the actual breach do not make second Q ready without visible real frost',()=>{
 const control=new IceControl(),q=t=>({stage:'quell',page:1,clock:40+t,elapsed:t});
 for(const t of [.9,venomAt.hit,2.16,iceAt.break,iceAt.spit,iceAt.contact,iceAt.ready,iceAt.auto]){
  control.sample(q(t),false);assert.equal(control.press(q(t)),false);
 }
 const after=q(iceAt.auto+.01);control.sample(after,true);assert.equal(control.choice,'auto');
});
