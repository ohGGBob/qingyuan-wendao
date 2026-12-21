import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const m={exports:{}};
new Function('module','require',buildSync({stdin:{contents:'export * from "./src/story/HuanglongRecall736";export * from "./src/story/HuanglongSiegeView";export * as T from "three";',loader:'ts',resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text)(m,createRequire(import.meta.url));
const {Recall736Control,HuanglongRecall736,recallTime,siegeView,siegeSet,T}=m.exports;
const q=(elapsed,stage='siegeHear',page=0)=>({stage,page,elapsed,clock:60+elapsed});
const v=(...a)=>new T.Vector3(...a);
test('a fresh summit sightline + a new F only; do not complete an invisible or timer-only catch',()=>{
 const c=new Recall736Control();c.sample(q(.48),true);assert(!c.press(q(.49)));c.sample(q(.70),false);assert(!c.press(q(.7)));c.sample(q(.75),true);assert(!c.press(q(.832)));
 assert(c.press(q(.79)));assert(!c.press(q(.84)));const palm=v(1,2,3);
 c.observe(q(1.91),palm,palm,true,1);assert.equal(c.phase(q(1.91)),'flight');
 c.observe(q(1.21),palm.clone().add(v(.55,0,0)),palm,false,.41);c.observe(q(1.92),palm,palm,true,1);assert.equal(c.phase(q(1.92)),'flight');
 c.sample(q(2.57),true);assert.equal(c.phase(q(2.57)),'wait');assert(c.press(q(2.57)));
 c.observe(q(3.05),palm.clone().add(v(.62,0,.08)),palm,true,.53);
 c.observe(q(3.70),palm.clone().add(v(.2,0,0)),palm,true,1);assert.equal(c.phase(q(3.7)),'flight');
 c.observe(q(3.70),palm,palm,true,1);assert.equal(c.phase(q(3.7)),'caught');assert(!c.press(q(3.71)));
 const other=new Recall736Control();for(const [s,i] of [['siegeHear',1],['siegeTalk',0],['wisp',0],['lotusEntry',0]]){
  const a=q(10,s,i);other.sample(a,true);assert(!other.press(a)&&other.phase(a)==='off')
 }
});
for(const [aspect,dt,reduced] of [[1280/720,1/60,false],[390/810,1/30,false],[320/568,.08,true]]){
 test('actual trajectory, visible blade and real palm land '+[aspect,dt,reduced].join('/'),()=>{
  const world=new T.Group(),r=new HuanglongRecall736(world,reduced,true);
  const hero=siegeSet.han.clone(),palm=hero.clone().add(v(.32,1.33,.34)),entered=r.state;
  const camera=new T.PerspectiveCamera(40,aspect,.05,100);
  const draw=t=>{
   const a=q(t),sh=siegeView(a,aspect,reduced,{hero,outbound:v(),rider:v()},entered.phase(a)==='flight');
   camera.fov=sh.fov;camera.position.copy(sh.eye);camera.lookAt(sh.focus);camera.updateProjectionMatrix();camera.updateMatrixWorld();
   r.draw(a,palm,camera,true);
  };
  for(let t=.8;t<4;t+=dt){r.state.sample(q(t),true);draw(t)}
  assert.equal(r.root.visible,false,'no auto when player watches');
  r.state.sample(q(4),true);assert(r.state.press(q(4)));
  const blade=world.getObjectByName('青虹 · 可见的旧剑');let nearest=4,frames=0;
  for(let t=4+dt;t<6;t+=dt){
   r.state.sample(q(t),true);draw(t);
   if(blade.visible){frames++;nearest=Math.min(nearest,blade.getWorldPosition(v()).distanceTo(palm.clone().add(v(0,.032,0))))}
  }
  assert(frames>=13&&nearest<.034);assert.equal(r.state.phase(q(6)),'caught');assert(r.state.settled(q(6))>0.65);
  r.hide();assert(!r.root.visible);
 });
}
