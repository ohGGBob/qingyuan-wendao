import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import {Box3,Scene,Vector3} from 'three';
const out=buildSync({
  stdin:{contents:'export {CombatSystem} from "./src/combat/CombatSystem"; export {Enemy,EnemyManager} from "./src/combat/EnemyManager"',resolveDir:process.cwd(),loader:'ts'},
  define:{'import.meta.env.MODE':'"test"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'},
  bundle:true,platform:'node',format:'cjs',external:['three'],write:false
});
const mod={exports:{}},req=createRequire(import.meta.url);
new Function('module','require',out.outputFiles[0].text)(mod,req);
const {CombatSystem,Enemy,EnemyManager}=mod.exports,v=(x,y,z)=>new Vector3(x,y,z);
const gate=()=>({box:new Box3(v(-2,-1,-4),v(2,5,-3))});
function scene(t,{walls=[],terrain=()=>0}={}){
  const root=new Scene(),world={colliders:walls,terrain,ground:terrain,surface:()=>'stone',ripple(){}};
  const manager=new EnemyManager(root,world,false),messages=[];
  const c=new CombatSystem(root,world,manager,{play(){}},s=>messages.push(s));
  c.setProfile('nascent');c.enableThunderRecovery();c.bindAimYaw(()=>0);
  const p={position:v(0,0,0),velocity:v(0,0,0),mode:'ground',yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0};
  const add=(id,x,z,kind='melee')=>{
    const e=new Enemy(root,id,kind,v(x,0,z),manager.enemies.length);
    manager.enemies.push(e);return e;
  };
  let clock=0;
  const step=()=>{clock+=1/60;c.update(1/60,clock,p)};
  t.after(()=>c.dispose());
  return {c,p,world,add,messages,step};
}
test('a closer guard behind a pillar does not steal Tab from an exposed actor; toggle off is still immediate',t=>{
  const {c,p,add}=scene(t,{walls:[gate()]});add('behind',0,-7);
  const clear=add('open',8,-8);c.toggleLock(p);assert.equal(c.target?.id,clear.id);
  assert.equal(p.yaw,0);assert.equal(c.projectiles.length,0);assert.equal(p.qi,100);
  c.toggleLock(p);assert.equal(c.target?.id??null,null);
});
test('a ridge, a culled actor, a dead actor, zero health, and out-of-range actors do not count as a lock',t=>{
  const {c,p,add,messages}=scene(t,{terrain:(x,z)=>Math.abs(x)<1&&Math.abs(z+4)<.1?4:0});
  add('ridge',0,-8);add('culled',1,0).model.visible=false;add('dead',3,-1).alive=false;
  add('zero',5,0).health=0;add('far',140,0);
  c.toggleLock(p);assert.equal(c.target?.id??null,null);assert.ok(messages.at(-1)?.includes('锁定'));
});
test('preserve nearest-visible selection at the original body-radius boundary and behind the camera',t=>{
  const {c,p,add}=scene(t);const near=add('behind-view',0,132.5);
  const out=add('too-far',0,-132.7);c.toggleLock(p);assert.equal(c.target?.id,near.id);
  c.toggleLock(p);near.alive=false;c.toggleLock(p);assert.equal(c.target?.id??null,null);assert.ok(out.alive);
});
test('a moving door between two presses is respected even without a simulation tick',t=>{
  const wall=gate();wall.box.translate(v(24,0,0));const {c,p,add}=scene(t,{walls:[wall]});
  add('door',0,-8);add('clear',8,-9);
  c.toggleLock(p);assert.equal(c.target?.id,'door');c.toggleLock(p);
  wall.box.translate(v(-24,0,0));c.toggleLock(p);assert.equal(c.target?.id,'clear');
});
test('after Tab selects the exposed guard, Q follows that moving guard and deals real damage, not the guard behind the wall',t=>{
  const {c,p,add,step}=scene(t,{walls:[gate()]});const behind=add('behind',0,-7),clear=add('open',9,-9);
  c.toggleLock(p);c.thunder(p);let followed=false;
  for(let i=0;i<95;i++){
    // Move the exposed target laterally after release.
    if(i>17&&i<32){clear.position.x+=.09;clear.target.x+=.09;}
    step();if(c.projectiles.some(s=>s.owner?.id==='open'))followed=true;
  }
  assert.ok(followed);assert.ok(clear.health<clear.maxHealth);assert.equal(behind.health,behind.maxHealth);
  assert.equal(c.thunderCharges,7);
});
test('manual empty aim remains a free shot, no guard is hit through the pillar',t=>{
  const {c,p,add,step}=scene(t,{walls:[gate()]});const behind=add('hidden',0,-8);
  c.thunder(p);for(let i=0;i<100;i++)step();
  assert.equal(c.target?.id??null,null);assert.equal(behind.health,behind.maxHealth);assert.equal(c.thunderCharges,7);
});
