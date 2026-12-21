import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildSync} from 'esbuild';
import {Scene,Box3,Vector3} from 'three';
const source=process.env.QY_FAN_SOURCE||process.cwd();
const contents='export {CombatSystem} from "./src/combat/CombatSystem";export {Enemy,EnemyManager} from "./src/combat/EnemyManager";';
const bin=buildSync({stdin:{contents,resolveDir:source,loader:'ts'},bundle:true,platform:'node',format:'cjs',external:['three'],write:false,
  define:{'import.meta.env.MODE':'"test"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'}}),mod={exports:{}};
new Function('module','require',bin.outputFiles[0].text)(mod,createRequire(import.meta.url));
const {CombatSystem,Enemy,EnemyManager}=mod.exports;
const main=readFileSync(join(source,'src/main.ts'),'utf8');
const start=main.indexOf("      case 'KeyF':{\n        if(story.interact(p))"),end=main.indexOf("      case 'KeyR':",start);
assert.ok(start>=0&&end>start);
const onF=new Function('story','p','interactables','savePlayer','combat','enemies','travel','animator',"switch('KeyF'){"+main.slice(start,end)+'}');
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
function setup(t,{walls=[],x=0,z=0}={}){
  const root=new Scene(),world={ground:()=>0,terrain:()=>0,surface:()=>'stone',ripple(){},colliders:walls},m=new EnemyManager(root,world,false);
  const c=new CombatSystem(root,world,m,{play(){}},()=>{});c.setProfile('nascent');c.bindAimYaw(()=>0);
  const p={position:v(x,0,z),velocity:v(),yaw:0,mode:'ground',health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0};
  const add=(id,x,z)=>{let e=new Enemy(root,id,'melee',v(x,0,z),m.enemies.length);m.enemies.push(e);return e;};
  const observations={guide:new Set(),events:[],followed:new Set()};
  let now=0;
  function step(n){
    for(let i=0;i<n;i++){
      const dt=1/90;now+=dt;c.update(dt,now,p);m.update(dt,now,p,()=> 'miss');
      for(const s of c.projectiles)if(s.travelling&&s.owner){
        if(!observations.guide.has(s.owner.id))observations.events.push([Number(now.toFixed(3)),s.owner.id]);
        observations.guide.add(s.owner.id);
        if(s.owner.culledByRange||!s.owner.model.visible)observations.followed.add(s.slot);
      }
    }
  }
  function cast(){const no=()=>false;
    onF({interact:no},p,{interact:no},()=>assert.fail('formal save touched'),c,m,{},{});assert.equal(c.projectiles.length,72);
  }
  t.after(()=>c.dispose());
  return {c,m,p,observations,add,step,cast};
}
test('a locked moving guard stays the guide even when a different guard cuts closer after F',t=>{
  const {c,p,add,step,cast,observations}=setup(t),a=add('selected',0,-96);
  a.health=1000;step(1);c.toggleLock(p);assert.equal(c.target,a);cast();step(60);
  const b=add('crossing',12,-69),bx=b.health,old=a.position.clone();step(520);
  assert.ok(a.position.distanceTo(old)>.4);assert.deepEqual([...observations.guide],['selected']);
  assert.equal(c.stats.swords,72);assert.ok(a.health<1000);assert.equal(b.health,bx);
});
test('after the chosen actor falls, spare swords follow the visible camp, not a nearer hidden guard beyond the active district',t=>{
  // At 148 m the engine hides the inactive camp, while the diagonal camp at 136 m is rendered.
  // No forced visibility flags: EnemyManager makes the same range decision used by the world.
  const {c,m,p,add,step,cast,observations}=setup(t);
  const primary=add('lead',0,-104),absent=add('inactive',0,-148),visible=add('open',58,-123);
  primary.health=1;step(1);assert.equal(absent.culledByRange,true);assert.equal(absent.model.visible,false);assert.equal(visible.model.visible,true);
  c.toggleLock(p);assert.equal(c.target,primary);cast();step(590);
  t.diagnostic(JSON.stringify({guides:observations.events,ghostSlots:observations.followed.size,health:[primary,absent,visible].map(e=>[e.id,e.health]),shots:c.stats.swords}));
  assert.equal(primary.alive,false);assert.ok(observations.guide.has('lead'));assert.equal(observations.followed.size,0);
  assert.ok(observations.guide.has('open'));assert.equal(absent.health,absent.maxHealth);assert.ok(visible.health<visible.maxHealth);
  assert.equal(c.stats.swords,72);
});
test('after a kill an exposed farther witness is preferred to a closer body behind stone',t=>{
  const walls=[{box:new Box3(v(-9,-1,-95),v(6,8,-88))}];
  const {c,p,add,step,cast,observations}=setup(t,{walls});
  const a=add('lead',0,-78),blocked=add('behind-wall',0,-101),b=add('outside',30,-86);
  a.health=1;step(1);c.toggleLock(p);assert.equal(c.target,a);cast();step(600);
  assert.equal(a.alive,false);assert.deepEqual([...observations.guide].sort(),['lead','outside']);assert.equal(blocked.health,blocked.maxHealth);assert.ok(b.health<b.maxHealth);
});
test('a volley coasts away on an empty track without striking an inactive body on its line',t=>{
  const {p,c,add,step,cast,observations}=setup(t),primary=add('lead',0,-104),absent=add('inactive',0,-148);
  primary.health=1;step(1);c.toggleLock(p);cast();step(550);
  t.diagnostic(JSON.stringify({guides:observations.events,ghostSlots:observations.followed.size,hiddenHp:absent.health}));
  assert.equal(primary.alive,false);assert.equal(absent.model.visible,false);assert.equal(absent.health,absent.maxHealth);
  assert.equal(observations.followed.size,0);assert.equal(c.projectiles.length,0);assert.equal(c.stats.swords,72);
  assert.equal(c.volley.hits+c.volley.stops+c.volley.misses,72);assert.ok(c.volley.misses>0);
  t.diagnostic(JSON.stringify({hits:c.volley.hits,blocked:c.volley.stops,expired:c.volley.misses}));
});

test('crossing the active-district boundary after launch drops the original guide, including blades still orbiting the player',t=>{
  const {p,c,add,step,cast,observations}=setup(t);
  // A patrolling guard can be closer than its camp anchor. The production manager
  // decides visibility from home, so two metres of ordinary retreat suffice.
  const a=add('edge',0,-144);a.position.z=-129;a.target.z=-129;
  step(1);assert.ok(a.model.visible);cast();step(62);
  assert.ok(c.projectiles.some(s=>s.travelling&&s.owner===a));
  assert.ok(c.projectiles.some(s=>!s.travelling&&s.owner===a));
  const b=add('open',31,-102);
  for(let i=0;i<45;i++){p.position.z+=.045;step(1);}
  assert.equal(a.culledByRange,true);assert.equal(a.model.visible,false);
  step(1);
  assert.ok(!c.projectiles.some(s=>s.owner===a));assert.ok(c.projectiles.some(s=>s.owner===b));
  step(510);assert.equal(a.health,a.maxHealth);assert.ok(b.health<b.maxHealth);
  assert.equal(c.stats.swords,72);assert.equal(c.projectiles.length,0);
  t.diagnostic(JSON.stringify({edge:a.health,visible:b.health,successors:observations.events}));
});
test('a fresh F does not select a living but already inactive guard within the nominal cast range',t=>{
  const {p,c,add,step,cast}=setup(t);
  const inactive=add('already-inactive',0,-148),b=add('still-visible',44,-125);
  // Just inside the ordinary cast radius, but its guardian origin remains inactive.
  inactive.position.z=-133;inactive.target.z=-133;step(1);assert.equal(inactive.culledByRange,true);
  cast();assert.ok(c.projectiles.every(s=>s.owner===b));step(550);
  assert.equal(inactive.health,inactive.maxHealth);assert.ok(b.health<b.maxHealth);assert.equal(c.stats.swords,72);
});
test('manual designated guard leaving view behind a shut gate is not permission to divert onto a third party',t=>{
  const moving={box:new Box3(v(20,-1,-68),v(24,7,-58))};
  const {p,c,add,step,cast}=setup(t,{walls:[moving]});
  const a=add('selected',0,-85);step(1);c.toggleLock(p);cast();step(61);
  const b=add('open',28,-65);
  moving.box.translate(v(-22,0,0));step(490);
  assert.equal(a.alive,true);assert.equal(a.health,a.maxHealth);assert.equal(b.health,b.maxHealth);
  assert.equal(c.stats.swords,72);assert.equal(c.projectiles.length,0);
});

