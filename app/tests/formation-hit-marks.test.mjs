import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import {Scene,Vector3,Group,Raycaster,PerspectiveCamera,Vector2} from 'three';
const req=createRequire(import.meta.url),m={exports:{}},mods=['combat/FormationHitMarks','combat/CombatSystem','combat/EnemyManager','world/WorldBuilder','engine/Physics'];
const packed=buildSync({stdin:{contents:mods.map(s=>'export * from "./src/'+s+'";').join('\n'),loader:'ts',resolveDir:process.cwd()},
  define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true','import.meta.env.MODE':'"test"'},bundle:true,platform:'node',format:'cjs',external:['three'],write:false});
new Function('module','require',packed.outputFiles[0].text)(m,req);
const {CombatSystem,FormationHitMarks,EnemyManager,WorldBuilder,Physics}=m.exports;
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const marks=(g)=>g.children.filter(o=>o.isSprite&&/^(金丝触敌|大庚合绞) · /.test(o.name));
function actor(){return {culledByRange:false,alive:true,model:new Group()}}
test('on an original arena sentry, only landed V cuts issue per-victim receipts, including the lethal clipped loss, never the nominal 54',t=>{
 const scene=new Scene(),world=new WorldBuilder(scene),en=new EnemyManager(scene,world,true,true),physics=new Physics(world);
 const c=new CombatSystem(scene,world,en,{play(){}},()=>{}),guard=en.enemies[0];t.after(()=>c.dispose());
 const p={position:V(-42,world.ground(-42,466,26),466),velocity:V(),mode:'ground',yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0};
 c.setProfile('nascent');c.setFormationDrill(true,true);c.bindAimYaw(()=>0);
 const input={axes:()=>[0,0],down:()=>false,shift:false},h=1/90;
 let time=0;const tick=()=>{time+=h;physics.update(h,p,input,0,0,c.target?Math.atan2(c.target.position.x-p.position.x,p.position.z-c.target.position.z):null,en.enemies);assert.ok(Number.isFinite(p.yaw));c.update(h,time,p);en.update(h,time,p,(n,e,k)=>c.receive(p,n,e,k))};
 const step=n=>{for(let i=0;i<n;i++)tick()};
 step(90);c.toggleLock(p);c.castFormation(p,0);step(36);
 assert.equal(guard.health,82);assert.equal(marks(c.effects.root).length,0);c.castFormation(p,0);step(60);
 assert.equal(guard.health,82);assert.equal(marks(c.effects.root).length,0,'cancelled cast stays silent');
 // A fresh equivalent setup (no synthetic cooldown removal).
 for(let i=0;i<1200&&c.cooldowns.V>0;i++)tick();
 c.castFormation(p,0);
 let sole,tex;const hit=[];
 for(let i=0;i<450&&guard.alive;i++){const before=guard.health;tick();if(before!==guard.health){
   const list=marks(c.effects.root).filter(o=>o.visible);assert.equal(list.length,1);
   const o=list[0];if(sole){assert.equal(o,sole);assert.equal(o.material.map,tex)}else {sole=o;tex=o.material.map}
   hit.push([before,guard.health,o.name]);assert.equal(o.position.x,guard.target.x);assert.equal(o.material.depthTest,true);assert.equal(o.material.depthWrite,true);assert.ok(o.material.alphaTest>=.1);
 }}
 assert.deepEqual(hit,[[82,64,'金丝触敌 · -18'],[64,46,'金丝触敌 · -18'],[46,0,'大庚合绞 · -46']]);step(80);
 assert.equal(sole.visible,false);assert.equal(marks(c.effects.root).length,1);t.diagnostic(JSON.stringify(hit));
});
test('frozen witnesses show independent losses at their own target and obey occlusion/range/lifetime; setup, invulnerability and no-health contacts spawn nothing',()=>{
 const root=new Group(),fx=new FormationHitMarks(root),a=actor(),b=actor();
 for(const x of [0,-1,NaN,Infinity])fx.settled(a,V(),x,false,1);
 a.model.visible=false;fx.settled(a,V(),5,false,1);a.culledByRange=true;a.alive=false;fx.settled(a,V(),5,true,1);
 assert.equal(root.children.length,0);a.model.visible=true;a.culledByRange=false;a.alive=true;
 const at1=V(-2,1,3),at2=V(3,1,3);
 fx.settled(a,at1,18,false,1);fx.settled(b,at2,4.25,true,1);
 const [one,two]=root.children;assert.equal(one.name,'金丝触敌 · -18');assert.equal(two.name,'大庚合绞 · -4.3');
 at1.set(77,77,77);fx.tick(1.2,true);assert.equal(one.position.x,-2);assert.equal(one.position.z,3);assert.ok(Math.abs(one.position.y-2.18)<1e-9);fx.tick(1.24,false);assert.ok(one.position.y>2.18);
 assert.deepEqual(new Raycaster().intersectObject(one),[]);b.culledByRange=true;fx.tick(1.25,false);assert.equal(two.visible,false);
 fx.tick(1.46,false);assert.equal(one.visible,false);fx.settled(a,V(),.032,false,2);assert.equal(one.name,'金丝触敌 · -<0.1');fx.clear();assert.ok(root.children.every(o=>!o.visible));
 fx.dispose();assert.equal(root.children.length,0);
});
test('screen-space stamp keeps the same CSS height at different sizes, no per-contact material churn or ghost draw after reset',()=>{
 const root=new Group(),fx=new FormationHitMarks(root),as=Array.from({length:5},actor);as.forEach((a,i)=>fx.settled(a,V(i),i+1,i===3,2));assert.equal(root.children.length,4);
 for(const [W,H] of [[1280,720],[390,810]]){
  const cam=new PerspectiveCamera(55,W/H,.1,1000);for(const [i,o] of root.children.entries()){
    o.onBeforeRender({getSize:t=>t.copy(new Vector2(W,H))},null,cam);assert.ok(Math.abs(o.scale.y*cam.projectionMatrix.elements[5]*H*.5-(i===3?27:22))<.0001);
    const alpha=o.material.map.image.data.filter((_,j)=>j%4===3&&o.material.map.image.data[j]>160);assert.ok(alpha.length>70);
  }
 }
 const before=root.children.map(o=>o.material.map.uuid);fx.tick(3,false);fx.settled(as[4],V(),18,false,4);
 assert.equal(root.children.length,4);assert.deepEqual(root.children.map(o=>o.material.map.uuid),before);
 fx.dispose();assert.equal(root.children.length,0);
});
