import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildSync} from 'esbuild';
import {Scene,Vector3,Box3,Matrix4} from 'three';

const source=process.env.QY_VOLLEY_SOURCE||process.cwd();
const out=buildSync({stdin:{contents:[
 'export {CombatSystem} from "./src/combat/CombatSystem";','export {EnemyManager} from "./src/combat/EnemyManager";',
 'export {WorldBuilder} from "./src/world/WorldBuilder";','export {CameraController} from "./src/engine/CameraController";',
 'export {VolleyFraming} from "./src/combat/VolleyFraming";','export {InputManager} from "./src/engine/InputManager";',
 'export {ArenaSession} from "./src/story/ArenaSession";','export {resolveScenario} from "./src/data/scenarioLab";',
].join('\n'),resolveDir:source,loader:'ts'},bundle:true,platform:'node',format:'cjs',external:['three'],write:false,
 define:{'import.meta.env.MODE':'"production"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'}});
const m={exports:{}};
new Function('module','require',out.outputFiles[0].text)(m,createRequire(import.meta.url));
const {CombatSystem,EnemyManager,WorldBuilder,CameraController,VolleyFraming,InputManager,ArenaSession,resolveScenario}=m.exports;
const base=new WorldBuilder(new Scene(),false,'mountain');
const main=readFileSync(join(source,'src/main.ts'),'utf8');
const between=(a,b)=>{
 const i=main.indexOf(a),end=main.indexOf(b,i+a.length);assert.ok(i>=0&&end>i,a);return main.slice(i,end);
};
const wiring=new Function('combinedNascent','trial','VolleyFraming','combat','camera',
 between('  const volleyFrame=','  if(bixiePractice){')+'return volleyFrame;');
const onF=new Function('story','p','interactables','savePlayer','combat','enemies','travel','animator',
 "switch('KeyF'){"+between("      case 'KeyF':{\n        if(story.interact(p))","      case 'KeyR':")+'}');
const frameLens=new Function('volleyFrame','camera','combat','interruptTrialShot','dx','dy','p',
 'if(false){}\n'+between('    else if(volleyFrame)camera.rehearsalScale=', '    camera.update'));
const v=(...args)=>new Vector3(...args);
function put(k,value,clean){
 const old=Object.getOwnPropertyDescriptor(globalThis,k);
 Object.defineProperty(globalThis,k,{value,configurable:true,writable:true});
 clean.push(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
}
const evt=(type,fields)=>Object.assign(new Event(type,{cancelable:true}),fields);
function perform({id='nascent-combat',w=390,h=844,wall=false,quiet=false,blocked='',input='mouse',manual=false,locked=false,withoutFan=false,seconds=2.4}={}){
 const undo=[],win=new EventTarget(),doc=new EventTarget();doc.body={classList:{contains:()=>false}};
 put('window',win,undo);put('document',doc,undo);put('innerWidth',w,undo);put('innerHeight',h,undo);put('matchMedia',()=>({matches:quiet}),undo);
 let combat;
 try{
 const scene=new Scene(),z=id==='nascent-arsenal'?476:466;
 const world={terrain:base.terrain.bind(base),ground:base.ground.bind(base),surface:base.surface.bind(base),ripple(){},
  bossSite:base.bossSite,colliders:[...base.colliders]};
 const f=v(-42,world.ground(-42,z,26),z);
 if(wall)world.colliders.push({box:new Box3(f.clone().add(v(2.8,-.1,-4)),f.clone().add(v(3.6,8,4))),climbable:false});
 const p={position:f.clone(),velocity:v(),mode:blocked==='plunge'?'plunge':'ground',yaw:0,health:100,maxHealth:100,qi:blocked==='qi'?99:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0};
 const camera=new CameraController(world);camera.setAspect(w/h);
 const enemies=new EnemyManager(scene,world,true),messages=[];
 combat=new CombatSystem(scene,world,enemies,{play(){}},msg=>messages.push(msg));
 const trial=resolveScenario(id),combined=id==='nascent-arsenal',volleyFrame=wiring(combined,trial,VolleyFraming,combat,camera);
 if(withoutFan)combat.effects.portrait.view=undefined;
 combat.setProfile(trial?.profile??'mortal');combat.bindAimYaw(()=>camera.yaw);
 combat.setFormationDrill(combined);combat.setSplitLoadout(combined||id==='nascent-combat'?9:7,'sword');
 if(blocked==='formation'){combat.castFormation(p,0);assert.equal(combat.formation.phase,'laying');}
 if(blocked==='cooldown')combat.cooldowns.F=1.8;
 if(blocked==='split'){assert.ok(combat.castSwordShadows(p));for(let i=1;i<=26;i++)combat.update(1/120,i/120,p);assert.ok(combat.projectiles.some(s=>s.type==='shadowBlade'));}
 if(locked)combat.toggleLock(p);
 const aim=()=>combat.target?{position:combat.target.target,kind:combat.target.kind}:null;
 camera.update(1,p,aim(),0,null,0,true);
 const active=new InputManager(new EventTarget(),()=>{});
 if(input==='touch')win.dispatchEvent(evt('qingyuan-action',{detail:'F'}));
 else{assert.equal(win.dispatchEvent(evt('keydown',{code:'KeyF'})),false);
  win.dispatchEvent(evt('keydown',{code:'KeyF',repeat:true}));win.dispatchEvent(evt('keyup',{code:'KeyF'}));}
 assert.deepEqual(active.consume(),['KeyF']);assert.equal(active.down('KeyF'),false);
 let saves=0;
 const exactStory=blocked==='interact'?{interact:()=>true}:new ArenaSession();
 onF(exactStory,p,{interact:()=>false},()=>saves++,combat,enemies,{},{});
 const blade=combat.effects.blades,originCount=combat.projectiles.filter(s=>s.type==='blade').length,
  shown=[],positions=new Matrix4(),point=v(),shots=new Map();
 const originSlots=combat.projectiles.filter(s=>s.type==='blade').map(s=>s.slot).sort((a,b)=>a-b);
 if(!originCount)return {originCount,originSlots,qi:p.qi,messages,saves};
 const original=combat.effects.sword.bind(combat.effects);
 combat.effects.sword=(...args)=>{
  const before=blade.count;original(...args);
  if(blade.count>before){blade.getMatrixAt(before,positions);shots.set(args[2],{flying:args[4],m:positions.toArray()});}
 };
 let time=combat.time||0,carry=0;
 for(let k=1;k<=Math.round(seconds*60);k++){
  const dt=1/60,freeze=Math.min(dt,combat.hitstop);combat.hitstop=Math.max(0,combat.hitstop-dt);
  const slow=Math.min(dt-freeze,combat.slow);combat.slow=Math.max(0,combat.slow-dt);
  carry=Math.min(.115,carry+(dt-freeze)-slow*.65);
  while(carry>=1/120){const step=Math.min(carry,1/90);time+=step;shots.clear();
   combat.update(step,time,p);enemies.update(step,time,p,(d,e,k)=>combat.receive(p,d,e,k));carry-=step;
   if(combat.hitstop>0){carry=0;break;}}
  const drag=manual&&k>10&&k<14;
  if(drag)camera.look(6,4.5,dt);
  frameLens(volleyFrame,camera,combat,drag,drag?6:0,drag?4.5:0,p);
  camera.update(dt,p,aim(),combat.shake,null,k*dt);camera.camera.updateMatrixWorld(true);
  if(![30,42,54,72,102,126,144].includes(k))continue;
  const mesh=blade.geometry.attributes.position.array,cameraPose=[camera.camera.position.toArray(),camera.camera.quaternion.toArray(),camera.camera.fov,camera.yaw,camera.pitch];
  let whole=0;
  for(const {m} of shots.values()){
   positions.fromArray(m);if(Math.hypot(m[4],m[5],m[6])<.034)continue;
   let safe=true;
   for(let i=0;i<mesh.length;i+=3){
    point.set(mesh[i],mesh[i+1],mesh[i+2]).applyMatrix4(positions).project(camera.camera);
    if(Math.abs(point.x)>1-2/w||Math.abs(point.y)>1-2/h||Math.abs(point.z)>1){safe=false;break;}
   }
   if(safe)whole++;
  }
  shown.push({k,whole,drawn:blade.count,cameraPose,amount:combat.effects.portrait.amount,
   launched:combat.stats.swords,hits:combat.volley.hits,stops:combat.volley.stops,qi:p.qi,enemy:enemies.enemies.map(e=>e.health),
   all:[...shots.entries()],fly:[...shots.entries()].filter(([,s])=>s.flying)});
 }
 return {originCount,originSlots,shown,hasLens:!!volleyFrame,saves,messages};
 }finally{combat?.dispose();undo.reverse().forEach(fn=>fn());}
}
test('F or the same touch event still launches 72 real swords; plain tall screens now fit the parked ones without pulling the camera',()=>{
 for(const [w,h,input,old] of [[390,844,'touch',15],[320,720,'mouse',13],[430,740,'touch',28]]){
  const before=perform({w,h,input,withoutFan:true}),now=perform({w,h,input});
  const a=before.shown[0],b=now.shown[0];assert.equal(a.drawn,72);assert.equal(b.drawn,72);
  assert.equal(a.whole,old);assert.equal(b.whole,72,'existing reserved portrait fan now wired to ordinary nascent combat');
  assert.equal(now.hasLens,false);assert.equal(now.saves,0);
  assert.deepEqual(now.originSlots,Array.from({length:72},(_,i)=>i));
  assert.equal(now.shown.at(-1).launched,72);assert.equal(now.originCount,72);
  for(let i=0;i<now.shown.length;i++){
   const {cameraPose,launched,hits,stops,qi,enemy,fly}=now.shown[i],z=before.shown[i];
   assert.deepEqual({cameraPose,launched,hits,stops,qi,enemy,fly},{cameraPose:z.cameraPose,launched:z.launched,hits:z.hits,stops:z.stops,qi:z.qi,enemy:z.enemy,fly:z.fly});
  }
  console.log('[portrait-frustum] '+JSON.stringify({w,h,before:a.whole,after:b.whole,sameCamera:true,sameFlight:true,launched:72}));
 }
});
test('landscape, near wall, very narrow and reduced motion preserve every original mesh and camera sample',()=>{
 for(const props of [{w:1280,h:720},{w:844,h:390},{w:288,h:870},{wall:true},{quiet:true}]){
  assert.deepEqual(perform({...props,withoutFan:true,seconds:1.2}),perform({...props,seconds:1.2}));
 }
});
test('manual switches or a lock keep the same camera, damage and projectile trajectories; combined zoom is still its own route',()=>{
 for(const props of [{manual:true},{locked:true}]){
  const a=perform({...props,withoutFan:true}),b=perform(props);
  for(let i=0;i<a.shown.length;i++){
   const x=a.shown[i],y=b.shown[i];
   assert.deepEqual([x.cameraPose,x.fly,x.hits,x.stops],[y.cameraPose,y.fly,y.hits,y.stops]);
  }
  assert.ok(b.shown[0].whole>a.shown[0].whole);
 }
 assert.equal(perform({id:'nascent-arsenal',seconds:.55}).hasLens,true);
});
test('portrait fit cannot create a shot for Gold Core, non-combat/dialogue use, empty qi, recast, plunge, split or V',()=>{
 for(const [id,blocked] of [['core-combat',''],['e077-return',''],['nascent-combat','qi'],['nascent-combat','cooldown'],['nascent-combat','plunge'],['nascent-combat','interact'],['nascent-combat','split'],['nascent-arsenal','formation']]){
  const y=perform({id,blocked,seconds:.55});assert.equal(y.originCount,0,id+' '+blocked);assert.equal(y.saves,0);
 }
});
