import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {buildSync} from 'esbuild';
import {Scene,Vector3} from 'three';
const out=buildSync({stdin:{contents:[
  'export {CombatSystem} from "./src/combat/CombatSystem";',
  'export {Enemy,EnemyManager} from "./src/combat/EnemyManager";',
  'export {yawToward} from "./src/engine/CameraController";',
  'export {Physics} from "./src/engine/Physics";',
  'export {WorldBuilder} from "./src/world/WorldBuilder";',
  'export {daGeng} from "./src/combat/DaGengFormation";',
  'export {resolveScenario} from "./src/data/scenarioLab";'
].join('\n'),resolveDir:process.cwd(),loader:'ts'},
define:{'import.meta.env.MODE':'"test"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'},
bundle:true,platform:'node',format:'cjs',external:['three'],write:false});
const mod={exports:{}};
new Function('module','require',out.outputFiles[0].text)(mod,createRequire(import.meta.url));
const {CombatSystem,Enemy,EnemyManager,yawToward,Physics,WorldBuilder,daGeng,resolveScenario}=mod.exports;
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const round=(x)=>Math.round(x*1000)/1000;
const h=1/90;
const flat={ground:()=>0,terrain:()=>0,surface:()=>'stone',colliders:[],ripple(){},spawn:v(),bossSite:v()};
let terrain;
const actualTerrain=()=>terrain??=(new WorldBuilder(new Scene()));
function rig(t,{real=true,simAI=real,first=true,z=466}={}){
 const root=new Scene(),world=real?actualTerrain():flat;
 const ps=real?v(-42,world.ground(-42,z,26),z):v();
 const p={position:ps,velocity:v(),mode:'ground',yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0};
 const en=new EnemyManager(root,world,real);
 if(!real)en.enemies.push(new Enemy(root,'guardian-0-0','melee',v(0,0,-11),0));
 const guard=en.enemies[0],messages=[],audio=[];
 const c=new CombatSystem(root,world,en,{play(s){audio.push(s)}},s=>messages.push(s));
 c.setProfile('nascent');c.setFormationDrill(true,first);c.bindAimYaw(()=>0);
 en.onIncomingOrbSweep=(a,b)=>c.receiveOrbSilk(a,b);
 const physics=new Physics(world);
 let time=0,forward=0;
 const input={axes:()=>[0,forward],down:()=>false,shift:false};
 const frame=()=>{
   time+=h;
   const target=c.target;
   const lockedYaw=target&&target.health>0?yawToward(target.position.x-p.position.x,target.position.z-p.position.z):null;
   physics.update(h,p,input,0,0,lockedYaw,en.enemies);c.update(h,time,p);
   assert.ok([p.yaw,...p.position.toArray(),...p.velocity.toArray()].every(Number.isFinite),'formation fixture player transform must stay finite');
   if(simAI)en.update(h,time,p,(n,e,k)=>c.receive(p,n,e,k));
 };
 const step=(seconds,axes=0,observe=()=>{})=>{
   forward=axes;
   for(let i=0;i<Math.round(seconds/h);i++){frame();observe()}
   forward=0;
 };
 const until=(predicate,seconds=3,axes=0)=>{
   forward=axes;
   for(let i=0;i<Math.round(seconds/h);i++){if(predicate()){forward=0;return true}frame()}
   forward=0;
   return !!predicate();
 };
 const cast=()=>c.castFormation(p,0);
 const mark=()=>({time:round(time),phase:c.formation.phase,blades:c.formation.placed,guardZ:round(guard.position.z),hp:guard.health,cue:c.formationCue??null});
 const moveGuard=(to)=>{guard.position.copy(to);guard.target.copy(to).add(v(0,1.22,0))};
 t.after(()=>c.dispose());
 return {world,c,p,en,guard,step,until,cast,messages,audio,moveGuard,mark};
}

test('independent arena waits for a player reading 1, 2 or 3 seconds and then accepts Tab + V, without fake early damage',t=>{
 for(const waiting of [1,2,3]){
   const {c,p,guard,step,until,cast,mark}=rig(t);
   const at=guard.position.clone();
   step(waiting);
   const prepared=mark();
   assert.ok(at.distanceTo(guard.position)<1e-8,'opening guard stays at the displayed arena start');
   assert.equal(prepared.hp,82); assert.equal(p.health,100);assert.match(prepared.cue??'',/守卫在等.* V /);
   c.toggleLock(p);
   assert.equal(c.target?.id,'guardian-0-0');
   cast();
   assert.equal(c.formation.phase,'laying');assert.equal(p.qi,100-daGeng.cost);
   const started=mark();assert.match(started.cue,/落剑 0\/36 · 未成阵，不伤敌/);
   step(.8);assert.equal(guard.health,82);const drawing=mark();assert.equal(drawing.phase,'laying');assert.ok(drawing.blades>0&&drawing.blades<36);
   assert.ok(until(()=>guard.health<82,2));
   const first=mark();assert.equal(first.phase,'armed');assert.equal(first.blades,36);assert.equal(first.hp,64);
   assert.match(first.cue,/触丝 1\/3 · 实扣 18伤 · 累计 18伤/);
   assert.ok(until(()=>guard.health===46,1));const second=mark();assert.match(second.cue,/触丝 2\/3 · 实扣 18伤 · 累计 36伤/);
   assert.ok(until(()=>guard.health===0,1));const close=mark();
   assert.match(close.cue,/第三次触丝 · 合绞实扣 46伤 · 累计 82伤 · 击破 1/);
   t.diagnostic(JSON.stringify({waiting,prepared,started,drawing,first,second,close}));
 }
});

test('actual live guard waits, then crosses from outside a fixed V weave by walking in, not by forced damage or a scripted move',t=>{
 const {c,p,en,guard,step,until,cast,mark}=rig(t);
 step(2);
 const at=guard.position.clone();
 step(1.30,-1);step(.22); // Real S / release. A stationary V cast between caster and foe.
 assert.ok(p.position.z>473);assert.ok(p.position.z<486);
 assert.equal(at.distanceTo(guard.position),0);
 cast();
 assert.equal(c.formation.phase,'laying');const placing=mark();
 assert.ok(until(()=>c.formation.phase==='armed',2));
 const armed=mark();
 assert.equal(armed.hp,82);assert.match(armed.cue,/金丝已成，引敌穿丝 · 0 伤/);
 assert.equal(en.holdingFormationSentry?.(guard)??false,false);
 assert.ok(until(()=>guard.health<82,3));
 const entered=mark();
 assert.ok(guard.position.z>at.z+.25,'sentry walked into existing weave before damage');
 assert.equal(entered.hp,64);assert.match(entered.cue,/触丝 1\/3 · 实扣 18伤/);
 t.diagnostic(JSON.stringify({realBackstep:p.position.z,guardHome:at.z,placing,armed,entered}));
});

test('an interrupted setup does not start the guard; approaching it or landing an independent attack releases the original aggression',t=>{
 {
  const {c,guard,messages,step,cast}=rig(t);
  step(1.5);const at=guard.position.clone();
  cast();step(.35);cast();
  assert.equal(c.formation.phase,'idle');
  assert.ok(messages.some(m=>m.includes('自行中止')));
  step(2);assert.equal(at.distanceTo(guard.position),0);assert.equal(guard.health,82);
 }
 {
  const {c,p,guard,step,en}=rig(t);
  step(1.5); const at=guard.position.clone();
  step(.95,1);step(.2);   // Real W toward the first sentry.
  assert.ok(guard.position.distanceTo(at)>.05);
  assert.equal(en.holdingFormationSentry?.(guard)??false,false);
  assert.equal(c.formation.phase,'idle');
  assert.ok(p.position.z<461);
 }
 {
  const {c,p,guard,step,until,en}=rig(t);
  step(1.5);const at=guard.position.clone();
  c.thunder(p); // independent combat trigger, not a synthetic hit or synthetic rage.
  assert.ok(until(()=>guard.health<82,2));step(.25);
  assert.equal(en.holdingFormationSentry?.(guard)??false,false);
  assert.ok(guard.position.distanceTo(at)>.05);
  assert.equal(c.formation.phase,'idle');
 }
});

test('leaving an actual strand clears its chain and gives no phantom damage; recall keeps actual summary after the swords are home',t=>{
 const {c,p,guard,step,until,cast,mark,moveGuard}=rig(t,{real:false});
 const at=guard.position.clone();
 c.toggleLock(p);
 cast();assert.ok(until(()=>guard.health===64,2));
 const first=mark();assert.match(first.cue,/触丝 1\/3/);
 moveGuard(v(8,0,-11));step(.30);
 const left=mark();assert.equal(left.hp,64);assert.match(left.cue,/已离丝 · 连触重计 · 累计 18伤/);
 step(.45);assert.equal(guard.health,64);
 moveGuard(at);
 assert.ok(until(()=>guard.health===46,1));const reentered=mark();
 assert.match(reentered.cue,/触丝 1\/3.*实扣 18伤.*累计 36伤/);
 cast();assert.equal(c.formation.phase,'recalling');const recall=mark();
 step(.7);const done=mark();
 assert.equal(done.phase,'idle');assert.equal(done.hp,46);
 assert.match(recall.cue,/金丝已收 · 累计 36伤/);assert.match(done.cue,/飞剑归位 · 累计 36伤/);
 assert.doesNotMatch(done.cue,/合绞/);
 t.diagnostic(JSON.stringify({first,left,reentered,recall,done}));
});

test('armed does not mean damage: the high enemy reads a miss, and an orb cuts threads rather than dealing player damage',t=>{
 {
  const {c,p,guard,step,until,cast,moveGuard}=rig(t,{real:false});
  moveGuard(v(0,4,-11));c.toggleLock(p);cast();
  assert.ok(until(()=>c.formation.phase==='armed',2));
  assert.match(c.formationCue??'',/锁点高于金丝 · 0 伤/);
  step(1);assert.equal(guard.health,82);
 }
 {
  const {c,p,guard,step,until,cast,moveGuard}=rig(t,{real:false});
  moveGuard(v(0,4,-11));c.toggleLock(p);cast();
  assert.ok(until(()=>c.formation.phase==='armed',2));
  const severed=c.receiveOrbSilk(v(-10,.87,-11),v(10,.87,-11));
  assert.ok(severed>0);assert.equal(guard.health,82);assert.equal(p.health,100);
  assert.match(c.formationCue??'',/来球能穿丝 · 未触丝 · 0 伤/);
  step(.14);assert.equal(guard.health,82);
 }
});

test('combined arsenal preserves exact f105 hit timestamps, damage and the old HUD, and does not use the staging hold',t=>{
 const {c,p,guard,step,until,cast,mark,en}=rig(t,{first:false,z:476});
 step(.8);c.toggleLock(p);
 assert.equal(en.holdingFormationSentry?.(guard)??false,false);
 assert.equal(c.formationCue,undefined);
 cast();
 const hit=[];
 for(const hp of [64,46,0]){
   assert.ok(until(()=>guard.health===hp,3));
   hit.push(mark());
 }
 const golden=[
  [2.122,64,'金丝已结 · 缚1 · 合绞1/3 · 共18伤 · V收5.7秒'],
  [2.556,46,'金丝已结 · 缚1 · 合绞2/3 · 共36伤 · V收5.3秒'],
  [2.989,0,'金丝已结 · 合绞46伤 · 3斩82伤 · 击破1 · V收4.8秒'],
 ];
 assert.deepEqual(hit.map(m=>[m.time,m.hp,m.cue]),golden);
 t.diagnostic(JSON.stringify(hit));
});

test('first-lesson gate is wired solely to the standalone scenario; the merged route stays an independent trial',()=>{
 const code=readFileSync('src/main.ts','utf8');
 assert.match(code,/setFormationDrill\(formationDrill,trial\?\.id==='formation-test'\)/);
 const solo=resolveScenario('formation-test');const arsenal=resolveScenario('nascent-arsenal');
 assert.equal(solo?.profile,'元婴');assert.match(solo?.reason??'',/守卫会等你起手/);
 assert.equal(arsenal?.profile,'元婴');assert.doesNotMatch(arsenal?.reason??'',/守卫会等你起手/);
 assert.match(arsenal?.reason??'',/V 布大庚剑阵.*同场配装不写入主线/);
});
