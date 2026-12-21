import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {test} from 'node:test';
import {Scene,Box3,Vector3} from 'three';
import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url), mod={exports:{}};
const bin=buildSync({stdin:{contents:'export {CombatSystem} from "./src/combat/CombatSystem";export {Enemy,EnemyManager} from "./src/combat/EnemyManager";',loader:'ts',resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',external:['three'],write:false,define:{'import.meta.env.MODE':'"test"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'}});
new Function('module','require',bin.outputFiles[0].text)(mod,req);
const {CombatSystem,Enemy,EnemyManager}=mod.exports,V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
function setup(t,kind='melee'){
 const scene=new Scene(), world={ground:()=>0,terrain:()=>0,surface:()=>'stone',ripple(){},colliders:[]};
 const npcs=new EnemyManager(scene,world,false),c=new CombatSystem(scene,world,npcs,{play(){}},()=>{});
 c.setProfile('nascent');c.enableThunderRecovery();c.bindAimYaw(()=>0);
 const p={position:V(),velocity:V(),yaw:0,mode:'ground',health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0};
 const add=(id,x,z,kind='melee')=>{const e=new Enemy(scene,id,kind,V(x,0,z),npcs.enemies.length);npcs.enemies.push(e);return e;};
 // Labelled patrol-edge fixture: camp anchor at -144; its guard is already
 // walking near the player. EnemyManager alone decides visibility each step.
 const primary=add('patrol',0,-144,kind);primary.position.z=-120;primary.target.z=-120;
 let now=0;const step=()=>{const h=1/90;now+=h;c.update(h,now,p);npcs.update(h,now,p,()=> 'miss');c.releaseDormantLock();c.afterPose();};
 step();c.toggleLock(p);assert.equal(c.target?.id,primary.id);
 t.after(()=>c.dispose());return {scene,world,npcs,c,p,add,step,primary};
}
test('release the player lock on actual district cull, not at an invented new distance; reentry requires a fresh Tab',t=>{
 const {p,c,step,primary}=setup(t);p.position.z=1;step();
 assert.equal(primary.culledByRange,false,'145 m exactly remains active');assert.equal(c.target?.id,primary.id);
 p.position.z=1.02;step();assert.equal(primary.culledByRange,true);assert.equal(c.target?.id??null,null);assert.equal(c.active,false);
 assert.equal(c.projectiles.length,0);assert.deepEqual([p.qi,p.health,c.thunderCharges],[100,100,8]);
 p.position.z=0;step();assert.equal(primary.model.visible,true);assert.equal(c.target?.id??null,null);c.toggleLock(p);assert.equal(c.target?.id,primary.id);
});
test('removing a departed lock does not turn off a live nearby threat or automatically choose it',t=>{
 const {p,c,step,primary,add}=setup(t);const close=add('nearby',3,-1);p.position.z=2;step();
 assert.equal(primary.culledByRange,true);assert.equal(c.target?.id??null,null);assert.equal(c.active,true);
 assert.equal(close.health,close.maxHealth);assert.deepEqual([c.stats.hits,c.stats.swords],[0,0]);
 c.toggleLock(p);assert.equal(c.target?.id,close.id);c.toggleLock(p);assert.equal(c.target?.id??null,null);
});
test('real cover, turning away, and a visible boss above the normal camp radius are not district unloads',t=>{
 const {p,c,step,world,primary}=setup(t,'boss');p.yaw=Math.PI;
 p.position.z=2;step();const mid=primary.target.clone().lerp(p.position.clone().add(V(0,1.23,0)),.5);
 world.colliders.push({box:new Box3(mid.clone().add(V(-12,-15,-2)),mid.clone().add(V(12,15,2)))});step();
 assert.equal(primary.model.visible,true);assert.equal(primary.culledByRange,false);assert.equal(c.target?.id,primary.id);
 c.toggleLock(p);assert.equal(c.target?.id??null,null);c.toggleLock(p);assert.equal(c.target?.id??null,null,'new acquisition still respects the pillar');
});
test('already ordered blades do not divert to a second guard when only body/camera lock is retired; no phantom pursuit marker',t=>{
 const {p,c,step,primary,add}=setup(t);c.ultimate(p);
 for(let i=0;i<56;i++)step();assert.ok(c.projectiles.some(q=>q.travelling));
 assert.ok(c.projectiles.some(q=>!q.travelling));const outside=add('exposed',31,-102);
 p.position.z=1.1;step();assert.equal(primary.culledByRange,true);assert.equal(c.target?.id??null,null);assert.equal(c.pursuitTarget?.id??null,null);
 let diverted=0;
 for(let i=0;i<550;i++){step();diverted+=c.projectiles.filter(q=>q.owner===outside).length;assert.notEqual(c.pursuitTarget?.id,primary.id);}
 assert.equal(diverted,0);assert.equal(primary.health,primary.maxHealth);assert.equal(outside.health,outside.maxHealth);
 assert.equal(c.stats.swords,72);assert.equal(c.projectiles.length,0);
 assert.equal(c.volley.hits+c.volley.stops+c.volley.misses,72);
});
