import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
const root=resolve(process.env.QY_TAB_ROOT??process.cwd());
const req=createRequire(join(resolve(process.env.QY_TAB_DEPS??root),'package.json'));
const {buildSync,transformSync}=req('esbuild');
const {Vector3,Scene,Box3}=req('three');
const contents=[
 'export {EnemyManager} from "./src/combat/EnemyManager";',
 'export {CombatSystem} from "./src/combat/CombatSystem";',
 'export {Physics} from "./src/engine/Physics";',
 'export {yawToward} from "./src/engine/CameraController";',
 'export {InputManager} from "./src/engine/InputManager";',
 'export {WorldBuilder} from "./src/world/WorldBuilder";'
].join('\n');
const {outputFiles:[{text:bundle}]}=buildSync({stdin:{contents,resolveDir:root,loader:'ts'},
 define:{'import.meta.env.MODE':'"production"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'},
 platform:'node',format:'cjs',bundle:true,write:false,external:['three']});
const state={exports:{}};new Function('module','require',bundle)(state,req);
const {EnemyManager,CombatSystem,Physics,yawToward,InputManager,WorldBuilder}=state.exports;
const source=readFileSync(join(root,'src/main.ts'),'utf8');
const once=(a,b,from=0)=>{
 const i=source.indexOf(a,from),j=source.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a);
 return source.slice(i,j);
};
const frameMark=source.indexOf('  function frame(dt:number,render=true){');
assert.ok(frameMark>0);
const queue=once('    const wasSurveying=!!survey?.view.active;','    if(survey?.view.active){',frameMark);
const scheduler=once('      const freeze=Math.min(dt,combat.hitstop);','    }else{',frameMark);
const action=once("      case 'Tab':combat.toggleLock(p);","      case 'CancelCombat':");
const order=source.match(/    combat\.update\(h,time,p\);\s*[^;\n]+;\s*enemies\.update\(h,time,p,\(damage,source,kind\)=>combat\.receive\(p,damage,source,kind\)\);/)?.[0];
assert.ok(order,'combat update before the orb update');
const updateBoth=order.replace(/^\s*bixiePractice\?\.tick\(h\);\s*$/m,'');
const native=transformSync(
 'let fixedCarry=0;const survey=undefined;function action(key:string){switch(key){'+action+'}}\n'
 +'function run(dt:number){'+queue+'mark();'+scheduler+'}\nrun;',
 {loader:'ts',format:'cjs'}).code.replace(/\brun;\s*$/,'return run;');
const frameFromSource=new Function('input','p','combat','sound','mark','sim',native);
const simulatePair=new Function('h','time','p','combat','enemies',updateBoth);
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const surface=()=>new WorldBuilder(new Scene());
const evt=(name,fields)=>Object.assign(new Event(name,{cancelable:true}),fields);
function session(world,x,z){
 const env=Object.fromEntries(['window','document','innerWidth','innerHeight'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const w=new EventTarget(),d=new EventTarget(),canvas=new EventTarget();
 Object.assign(d,{hidden:false,pointerLockElement:canvas,body:{classList:{contains:()=>false}}});
 Object.entries({window:w,document:d,innerWidth:1100,innerHeight:650}).forEach(([name,value])=>Object.defineProperty(globalThis,name,{value,writable:true,configurable:true}));
 const input=new InputManager(canvas,()=>{});
 const scene=new Scene(),enemies=new EnemyManager(scene,world,true),physics=new Physics(world);
 const notices=[], audio=[], events=[], sound={play(name,volume){audio.push({name,volume});}};
 const combat=new CombatSystem(scene,world,enemies,sound,n=>notices.push(n));
 combat.setProfile('core');combat.enableThunderRecovery();
 const p={position:V(x,world.ground(x,z,26),z),velocity:V(),mode:'ground',yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0,herbs:0,stones:0,pearls:0};
 const start=p.position.toArray();
 const body=V();
 let time=0, frames=0, observedLock=null, physSteps=0;
 const step=frameFromSource(input,p,combat,sound,()=>{observedLock=combat.target?.id??null;},h=>{
  time+=h;physSteps++;
  const locked=combat.target;
  const lockedYaw=locked&&locked.health>0?yawToward(locked.position.x-p.position.x,locked.position.z-p.position.z):null;
  const movement=physics.update(h,p,input,0,0,lockedYaw,enemies.enemies);
  assert.ok(!movement.respawn,'no test-side resets or HP intervention');
  simulatePair(h,time,p,combat,enemies);
  combat.afterPose(); // Same observation point as the production toPose() at the end of that fixed step.
 });
 const frame=(dt=1/90)=>{frames++;step(dt);return snap();};
 const snap=()=>({frame:frames,time,physSteps,lock:combat.target?.id??null,afterInput:observedLock,hp:p.health,qi:p.qi,
  stamina:p.stamina,pos:p.position.toArray(),q:combat.thunderCharges,parries:combat.stats.parries,hits:combat.stats.hits});
 function tab(channel='key'){
  events.push({at:time,frame:frames+1,e:channel==='touch'?'touch-lock':'Tab'});
  if(channel==='touch')w.dispatchEvent(evt('qingyuan-action',{detail:'lock'}));
  else{
   w.dispatchEvent(evt('keydown',{code:'Tab',repeat:false,ctrlKey:false,altKey:false,metaKey:false}));
   w.dispatchEvent(evt('keyup',{code:'Tab'}));
  }
 }
 function guard(){
  events.push({at:time,frame:frames+1,e:'right mouse guard'});
  canvas.dispatchEvent(evt('pointerdown',{pointerType:'mouse',pointerId:1,button:2,buttons:2,clientX:550,clientY:320}));
 }
 function distance(e){
  return e.globe?.position.distanceTo(body.copy(p.position).add(V(0,1.16,0)));
 }
 function close(){
  combat.dispose();
  for(const [name,old] of Object.entries(env))old?Object.defineProperty(globalThis,name,old):delete globalThis[name];
 }
 return {frame,snap,tab,guard,distance,notices,audio,events,combat,enemies,p,start,close};
}
function reflect(s,expected,dt=1/90){
 for(let i=0;i<3;i++)s.frame(dt); // Initial pose and stock range-cull, not a state rewrite.
 s.tab();s.frame(dt);
 const orb=s.combat.target;
 if(expected)assert.equal(orb?.id,expected);
 assert.ok(orb?.kind==='orb'&&orb.alive&&orb.health===orb.maxHealth&&orb.health===57,
  'a stock full-health orb must be the manual lock, got '+String(orb?.id));
 let guard=null, reflected=null;
 for(let i=0;i<380;i++){
  if(orb.boltAge>=0&&!orb.reflected&&!guard&&s.distance(orb)<2.04){
   guard={distance:s.distance(orb),redBoltAge:orb.boltAge,...s.snap()};
   s.guard();
  }
  const before=s.snap();
  const after=s.frame(dt);
  if(orb.reflected&&!reflected)reflected={...after,orbHP:orb.health,projectileDistance:s.distance(orb)};
  if(!orb.alive){
   assert.equal(orb.health,0);
   assert.ok(reflected&&guard,'normal projectile and original parry must precede death');
   assert.equal(orb.mode,'dead');
   assert.equal(after.parries,1);
   assert.equal(after.hits,1);
   assert.equal(orb.model.visible,false);
   assert.ok(after.physSteps>before.physSteps,'death resolved in the stock physics loop');
   assert.equal(after.lock,orb.id,'an engine-owned returning projectile leaves a stale reference until the next combat update');
   return {orb:orb.id,guard,reflected,dead:{...after,orbHP:orb.health,visible:orb.model.visible},start:s.start};
  }
 }
 throw new Error('no full reflected-hit path at '+JSON.stringify({orb:orb.id,pos:s.start,guard,reflected,last:s.snap()}));
}
function nearestCandidate(s){
 // Independent observation only; do not fill or force the actual target.
 return s.enemies.enemies.filter(e=>e.alive&&!e.culledByRange&&e.model.visible)
  .map(e=>({id:e.id,dist:Math.min(e.position.distanceTo(s.p.position),e.target.distanceTo(s.p.position))-e.radius,hp:e.health,p:e.position.toArray()}))
  .sort((a,b)=>a.dist-b.dist).slice(0,5);
}

let map;
function fixture(t,x=45,z=232){
 const w=map??=surface(),s=session(w,x,z);
 t.after(()=>s.close());
 return {world:w,s};
}
function witnessed(t,s,channel,dt,evidence,expectedId,distLo,distHi,expectedHP){
 const choices=nearestCandidate(s);
 const chosen=choices[0];
 assert.equal(chosen.id,expectedId);
 assert.ok(chosen.dist>distLo&&chosen.dist<distHi,'nearby range in this stock encounter');
 assert.equal(chosen.hp,expectedHP);
 const candidate=s.enemies.enemies.find(e=>e.id===expectedId);
 assert.equal(candidate.model.visible,true);assert.equal(candidate.culledByRange,false);
 s.tab(channel);const first=s.frame(dt);
 // Pure diagnostic on the old version: an extra actual input confirms the
 // living guard was always eligible, not brought into range by the patch.
 let extra=null;
 if(first.lock===null){s.tab(channel);extra=s.frame(dt);}
 t.diagnostic(JSON.stringify({channel,evidence,choices,first,extra,sourceEvents:s.events}));
 assert.equal(first.afterInput,expectedId,'first Tab is a new acquisition, before the next simulation step');
 assert.equal(first.lock,expectedId,'selection persists through the next normal update');
 assert.equal(s.combat.projectiles.length,0,'a lock is not a cast');
 assert.equal(candidate.health,expectedHP);
 assert.deepEqual([first.hp,first.qi,first.stamina,first.q],
  [evidence.dead.hp,evidence.dead.qi,evidence.dead.stamina,evidence.dead.q]);
 return first;
}
test('a full-health orb dies to its own parried bolt; the very next keyboard Tab acquires the original nearby guardian',t=>{
 const {s}=fixture(t);
 const evidence=reflect(s,'guardian-1-2');
 assert.deepEqual(evidence.start,[45,6,232]);
 assert.equal(evidence.dead.hp,100);
 witnessed(t,s,'key',1/90,evidence,'guardian-1-1',7.2,7.6,82);
});
test('the existing touch lock event on the same stale-input edge uses the other real orb, not a dead one',t=>{
 const {s}=fixture(t,210,-82);
 const evidence=reflect(s,'guardian-3-6');
 assert.deepEqual(evidence.start,[210,14,-82]);
 assert.equal(evidence.dead.hp,100);
 witnessed(t,s,'touch',1/90,evidence,'guardian-3-5',17.25,17.65,57);
});
test('a returning bolt without a manual reacquisition command still auto-clears, never picks a different enemy',t=>{
 const {s}=fixture(t);
 const evidence=reflect(s,'guardian-1-2');const next=s.frame();
 t.diagnostic(JSON.stringify({evidence,next,choices:nearestCandidate(s)}));
 assert.equal(next.lock,null);
 assert.equal(s.combat.projectiles.length,0);
 s.tab();assert.equal(s.frame().lock,'guardian-1-1','a genuinely later Tab retains old behavior');
});
test('a living explicit lock still toggles off on a second press, without damage or cost',t=>{
 const {s}=fixture(t);
 for(let i=0;i<3;i++)s.frame();
 s.tab();const first=s.frame();assert.equal(first.lock,'guardian-1-2');
 s.tab();const second=s.frame();assert.equal(second.afterInput,null);assert.equal(second.lock,null);
 assert.deepEqual([s.enemies.enemies.find(e=>e.id===first.lock).health,second.q,second.hp,second.qi],[57,6,100,100]);
 assert.equal(s.combat.projectiles.length,0);
});
test('if a diagnostic wall closes after the returning kill, the new Tab respects the original LoS and no-target feedback',t=>{
 const {s,world}=fixture(t);
 const evidence=reflect(s,'guardian-1-2');
 const second=s.enemies.enemies.find(e=>e.id==='guardian-1-1');
 assert.equal(nearestCandidate(s)[0].id,second.id);
 const m=s.p.position.clone().lerp(second.target,.5);
 const obstruction={box:new Box3(m.clone().add(V(-2,-1.5,-2)),m.clone().add(V(2,2.5,2))),climbable:false};
 world.colliders.push(obstruction); // Labelled CPU fixture only, not part of this mountain scene.
 try{
  s.tab();const current=s.frame();
  assert.equal(current.lock,null);
  assert.equal(s.combat.projectiles.length,0);
  assert.equal(second.health,82);
  t.diagnostic(JSON.stringify({fixture:'synthetic cover only',evidence,current,notices:s.notices}));
  assert.ok(s.notices.at(-1)?.includes('无遮挡的可锁定目标'),'do not silently consume Tab on a dead reference');
 }finally{world.colliders.splice(world.colliders.indexOf(obstruction),1);}
});
