import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {buildSync} from 'esbuild';
import {Box3,Group,Scene,Vector3} from 'three';

const entry=String.raw`
  export {ThunderWings} from "./src/combat/ThunderWings";
  export {ThunderGear} from "./src/combat/ThunderGear";
  export {WorldBuilder} from "./src/world/WorldBuilder";
  export {playableEdge,PLAYER_HEIGHT,PLAYER_RADIUS} from "./src/engine/BodyContact";
  export {allowedCanonAbility,canonOrder,parseCanon} from "./src/story/CanonRules";
  export {pursuitKey,PursuitControl} from "./src/story/HuanglongPursuitRules";
  export {HuanglongLotusAim} from "./src/story/HuanglongLotusAim";
  export {GaleNineFoldsCore} from "./src/combat/GaleNineFoldsCore";
  export {resolveScenario} from "./src/data/scenarioLab";
  export {techniqueLedger} from "./src/data/techniqueLedger";
`;
const out=buildSync({stdin:{contents:entry,resolveDir:process.cwd(),loader:'ts'},
  define:{'import.meta.env.MODE':'"test"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'},
  bundle:true,platform:'node',format:'cjs',external:['three'],write:false});
const mod={exports:{}}, req=createRequire(import.meta.url);
new Function('module','require',out.outputFiles[0].text)(mod,req);
const {ThunderWings,ThunderGear,WorldBuilder,playableEdge,PLAYER_HEIGHT,PLAYER_RADIUS,allowedCanonAbility,canonOrder,
  parseCanon,pursuitKey,PursuitControl,HuanglongLotusAim,GaleNineFoldsCore,resolveScenario,techniqueLedger}=mod.exports;
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const player=(mode='ground',position=v())=>({position,velocity:v(2,mode==='ground'?0:3,-1),mode,
  yaw:0,health:84,maxHealth:100,qi:78,maxQi:100,stamina:61,maxStamina:100,invulnerable:.075});
const makeWall=(at,wide=3,y=0,thickness=.015)=>({box:new Box3(v(-wide,y-.10,-at-thickness),v(wide,y+3,-at))});
const level=(options={})=>({ground:()=>0,terrain:()=>0,surface:()=>'stone',colliders:[],worldEdge:800,...options});
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const close=(a,b,what)=>assert.ok(Math.abs(a-b)<1e-7,(what??'distance')+': '+a+' expected '+b);
const release=(w,p)=>{assert.equal(w.tick(.134,p),null,'does not commit early');return w.tick(.002,p)};
function rig(t,world,profile='nascent',stock){
  const root=new Scene(),back=new Group(),pool=new ThunderGear(),notes=[];
  root.add(back);pool.configure(profile,true);let rings=0;
  const wings=new ThunderWings(root,back,world,stock??pool,m=>notes.push(m),()=>rings++);
  t.after(()=>wings.dispose());
  return {wings,notes,pool,rings:()=>rings};
}

test('clear ground: longer true relocation and preview, one shared charge, fixed cooldown, no resource/combat award',t=>{
  const {wings:w,pool,rings,notes}=rig(t,level());
  const p=player();
  assert.equal(w.start(p,0),true);
  const estimate=w.warning;
  assert.equal(pool.charges,8);assert.equal(w.start(p,1),false);
  const blink=release(w,p);
  assert.ok(blink);t.diagnostic('Flat committed: '+horizontal(blink.from,blink.to).toFixed(2)+' m; '+estimate);
  assert.equal(pool.charges,7);assert.equal(rings(),1);close(w.cooldown,1.4,'cooldown');
  assert.equal(w.start(p,0),false);assert.ok(w.warning?.includes('1.4 秒'));
  assert.deepEqual(p.velocity.toArray(),[0,0,0]);
  assert.equal(p.mode,'ground');assert.equal(p.health,84);assert.equal(p.qi,78);
  assert.equal(p.stamina,61);assert.equal(p.invulnerable,.075);assert.equal(p.position.y,0);
  assert.equal(notes.at(-1),'雷遁落定 · 余雷 7');
  for(let i=0;i<40;i++)w.tick(.035,p);
  assert.ok(w.cooldown<1e-7);
  assert.equal(pool.advance(4+5.99,true),0);assert.equal(pool.advance(.01,true),1);
  assert.equal(pool.charges,8,'retains the same idle recharge rules');
  assert.equal(estimate,'展翅 · 向前 35.2 米 · 余雷 8');
  assert.ok(w.arrival===null,'visual arrival no longer active after unchanged cooldown');
  close(horizontal(blink.from,blink.to),35.2);
});

test('sword flight uses its own longer cap; ordinary jumping still uses ground cap and keeps height/gravity',t=>{
  const normals={ground:35.2,air:35.2,fly:57.2};
  const receipts=[];
  for(const mode of ['ground','air','fly']){
    const {wings:w,pool}=rig(t,level(),'core');const p=player(mode,v(0,mode==='ground'?0:4,0));
    assert.ok(w.start(p,0));
    const b=release(w,p);assert.ok(b);
    const span=horizontal(b.from,b.to);
    t.diagnostic(mode+': '+span.toFixed(2)+' m');
    assert.equal(p.mode,mode);assert.equal(p.position.y,mode==='ground'?0:4);
    assert.deepEqual(p.velocity.toArray(),[0,mode==='ground'?0:3,0]);
    assert.equal(pool.charges,5);
    receipts.push([mode,span]);
  }
  for(const [mode,span] of receipts)close(span,normals[mode],mode);
});

test('analog left stick offset remains faithful down to its exact angle, avoids active motion steering on the release',t=>{
  const {wings:w,pool}=rig(t,level());const p=player();
  const yaw=.71, axes=[.54,-.215], dir=yaw+Math.atan2(...axes);
  assert.equal(w.start(p,yaw,axes),true);
  assert.equal(p.yaw,0);
  const b=release(w,p);assert.ok(b);assert.equal(pool.charges,7);
  const d=b.to.clone().sub(b.from);const n=v(Math.sin(dir),0,-Math.cos(dir));
  assert.ok(d.clone().normalize().distanceTo(n)<1e-7);
  assert.equal(p.yaw,dir);
  close(d.length(),35.2);
});

test('near wall (and a wall inserted during the wingbeat) costs nothing; an existing mid-wall stops at the same safe point',t=>{
  const early=level({colliders:[makeWall(5)]});
  {
    const {wings:w,pool,notes,rings}=rig(t,early);const p=player();
    assert.equal(w.start(p,0),false);assert.equal(w.tick(.24,p),null);
    assert.equal(w.cooldown,0);assert.deepEqual(p.position.toArray(),[0,0,0]);
    assert.equal(pool.charges,8);assert.equal(rings(),0);assert.match(notes.at(-1),/雷力未耗/);
  }
  {
    const p=player(),newWall=makeWall(5);
    const field=level({colliders:[]});
    const fresh=rig(t,field), x=fresh.wings;
    assert.ok(x.start(p,0)); field.colliders.push(newWall);
    assert.equal(release(x,p),null);assert.equal(fresh.pool.charges,8);assert.equal(x.cooldown,0);
    assert.deepEqual(p.position.toArray(),[0,0,0]);assert.equal(fresh.rings(),0);
    assert.match(fresh.notes.at(-1),/去路被截 · 雷力未耗/);
  }
  {
    const {wings:w,notes,pool}=rig(t,level({colliders:[makeWall(16)]}));const p=player();
    assert.ok(w.start(p,0));const b=release(w,p);assert.ok(b);
    close(horizontal(b.from,b.to),13.75);
    assert.match(w.warning,/13\.8 米 · 提前收翅/);assert.equal(pool.charges,7);
    assert.equal(notes.at(-1),'雷遁落定 · 余雷 7');
  }
});

test('a 15 mm thin gate in the newly reachable segment is swept before landing, not jumped over',t=>{
  const oldReach=26.4, gate=31;
  const {wings:w,pool}=rig(t,level({colliders:[makeWall(gate)]})), p=player();
  assert.ok(w.start(p,0));
  const b=release(w,p);assert.ok(b);
  const span=horizontal(b.from,b.to);
  t.diagnostic('Wall at 31 m => '+span.toFixed(3)+'m, '+w.warning);
  assert.ok(span>oldReach && span<gate-1.8);
  close(span,28.875);
  assert.match(w.warning,/提前收翅/); assert.equal(pool.charges,7);
});

test('a blocker just beyond the old cap never shortens its fully swept landing; a nearer blocker still forces old braking',t=>{
  for(const [mode,y,prior,obstruction] of [['ground',0,26.4,27],['fly',5,44,44.7]]){
    const {wings:w,pool}=rig(t,level({colliders:[makeWall(obstruction,3,y)]}));
    const p=player(mode,v(0,y,0));
    assert.ok(w.start(p,0));
    const b=release(w,p);assert.ok(b);
    close(horizontal(b.from,b.to),prior);
    assert.ok(-p.position.z+.35<obstruction);assert.equal(pool.charges,7);
    assert.match(w.warning,/提前收翅/);
  }
  const {wings:w,pool}=rig(t,level({colliders:[makeWall(26.45)]}));const p=player();
  assert.ok(w.start(p,0));const b=release(w,p);assert.ok(b);
  close(horizontal(b.from,b.to),24.2);assert.equal(pool.charges,7);
  assert.ok(-p.position.z+.35<26.45);
});

test('unknown ground beyond the known safe original range does not get crossed',t=>{
  for(const [mode,y,prior] of [['ground',0,26.4],['fly',4,44]]){
    const f=(_x,z)=>z<-(prior+.25)?NaN:0;
    const {wings:w,pool}=rig(t,mode==='fly'?level({terrain:f}):level({ground:f}));
    const p=player(mode,v(0,y,0)); assert.ok(w.start(p,0));
    const b=release(w,p);assert.ok(b);
    close(horizontal(b.from,b.to),prior);assert.equal(pool.charges,7);
    assert.match(w.warning,/提前收翅/);
  }
});

test('a rolling rise is walkable but step-downs and water in the extended segment still truncate',t=>{
  {
    const f=(_x,z)=>Math.max(0,-z)*.18, world=level({ground:f,terrain:f});
    const {wings:w}=rig(t,world);const p=player();
    assert.ok(w.start(p,0));const b=release(w,p);assert.ok(b);
    t.diagnostic('Gentle climb spans '+horizontal(b.from,b.to).toFixed(2)+' m, y='+b.to.y.toFixed(3));
    close(b.to.y,.18*horizontal(b.from,b.to));close(horizontal(b.from,b.to),35.2);
  }
  for(const world of [
    level({ground:(_x,z)=>z<-31?-.81:0,terrain:(_x,z)=>z<-31?-.81:0}),
    level({surface:(_x,z)=>z<-31?'water':'grass'}),
  ]){
    const {wings:w,pool}=rig(t,world);const p=player();
    assert.ok(w.start(p,0));const b=release(w,p);assert.ok(b);
    assert.equal(pool.charges,7);close(b.to.y,0);
    close(horizontal(b.from,b.to),29.15);
    assert.match(w.warning,/提前收翅/);
  }
  {
    const {wings:w,pool}=rig(t,level({surface:(_x,z)=>z<-9.1?'water':'grass'}));const p=player();
    assert.equal(w.start(p,0),false);assert.equal(pool.charges,8);
  }
});

test('a flying ridge in the extended segment, the playable square and invalid surfaces stay fail-closed',t=>{
  {
    const f=(_x,z)=>z<-50?8.25:0;
    const {wings:w}=rig(t,level({ground:f,terrain:f}));
    const p=player('fly',v(0,8,0));
    assert.ok(w.start(p,0));const b=release(w,p);assert.ok(b);
    close(horizontal(b.from,b.to),48.125);assert.equal(p.position.y,8);
    assert.match(w.warning,/提前收翅/);
  }
  {
    const world=level({worldEdge:38});const {wings:w,pool}=rig(t,world);const p=player();
    assert.ok(w.start(p,0));const b=release(w,p);assert.ok(b);
    assert.equal(pool.charges,7);assert.ok(Math.abs(p.position.z)<playableEdge(world.worldEdge));
    close(horizontal(b.from,b.to),29.15);
    assert.match(w.warning,/提前收翅/);
  }
  {
    const {wings:w,pool}=rig(t,level({ground:(_x,z)=>z<-18?NaN:0}));const p=player();
    assert.equal(w.start(p,0),false);assert.equal(pool.charges,8);
  }
});

test('windup cancellation / lost last shared charge / unavailable profile never grant movement',t=>{
  {
    const {wings:w,pool}=rig(t,level());const p=player();
    assert.ok(w.start(p,0));w.cancel();assert.equal(w.tick(.20,p),null);
    assert.equal(w.winding,false);assert.equal(pool.charges,8);assert.equal(p.position.z,0);
  }
  {
    const {wings:w,pool,notes}=rig(t,level(),'core');const p=player();
    for(let i=0;i<5;i++)assert.ok(pool.spend());
    assert.ok(w.start(p,0));assert.ok(pool.spend(),'a concurrent cast can spend the last charge');
    assert.equal(release(w,p),null);assert.equal(pool.charges,0);assert.equal(p.position.z,0);
    assert.equal(w.cooldown,0);assert.match(notes.at(-1),/风雷翅收回/);
  }
  {
    const {wings:w,pool}=rig(t,level(),'mortal');const p=player();
    assert.equal(pool.equipped,false);assert.equal(w.start(p,0),false);
    p.health=0;assert.equal(w.start(p,0),false);assert.equal(p.position.z,0);
  }
});

test('actual standard WorldBuilder: depart both trial pads without a false side wall; still stop at the stairs or in-flight terrain',t=>{
  const real=new WorldBuilder(new Scene());
  const round=(x)=>x===null?null:Number(x.toFixed(3));
  for(const [z,name,stairsHeading,hitAt,stoppedAt] of [[466,'雷遁试演',120,23.925,22],[476,'元婴合修',95,20.9,18.975]]){
    const y=real.ground(-42,z,26), modes={};
    for(const mode of ['ground','fly']){
      const {wings:w,pool}=rig(t,real);
      modes[mode]=[];
      for(let i=0;i<8;i++){
        pool.configure('nascent',true);w.reset();
        const p=player(mode,v(-42,y+(mode==='fly'?6:0),z)), yaw=i*Math.PI/4;
        if(w.start(p,yaw)){
          const b=release(w,p);assert.ok(b);
          const s=horizontal(b.from,b.to);
          assert.ok(s>=8.8-1e-7);
          assert.ok(Math.abs(p.position.x)<=playableEdge(real.worldEdge)&&Math.abs(p.position.z)<=playableEdge(real.worldEdge));
          assert.ok(real.colliders.every(({box})=>!box.containsPoint(p.position.clone().add(v(0,PLAYER_HEIGHT*.5,0)))));
          modes[mode].push(round(s));
        } else {
          assert.equal(pool.charges,8);
          modes[mode].push(null);
        }
      }
    }
    t.diagnostic(name+' at (-42, '+y.toFixed(2)+', '+z+'): '+JSON.stringify(modes));
    // These eight headings are safe on these ground pads. The old
    // obstruction in this sample was the swept heel still over its own floor.
    assert.deepEqual(modes.ground,Array(8).fill(35.2));
    close(Math.max(...modes.fly.filter(x=>x!==null)),57.2);
    assert.ok(modes.fly.some(x=>x===null||x<57.2),'an airborne route still meets actual rising terrain');
    // These off-axis ground paths cross their departing pad's lip and then
    // touch the separate WorldBuilder stair side, so braking must still win.
    const stair=real.colliders.find(({box})=>Math.abs(box.min.x+20.95)<.001&&Math.abs(box.min.z-478.160817)<.001)?.box;
    assert.ok(stair,'real stair slab is present, not substituting a mock obstacle');
    const {wings:w,pool}=rig(t,real), p=player('ground',v(-42,y,z)), yaw=stairsHeading*Math.PI/180;
    assert.equal(w.start(p,yaw),true);
    const b=release(w,p);assert.ok(b);close(horizontal(b.from,b.to),stoppedAt,name);
    assert.equal(pool.charges,7);
    assert.match(w.warning,/提前收翅/);
    assert.ok(b.to.x+PLAYER_RADIUS<stair.min.x,'stops upstream of the stairs, not across the obstacle');
    const touch=b.from.clone().addScaledVector(v(Math.sin(yaw),0,-Math.cos(yaw)),hitAt);
    assert.ok(touch.x+PLAYER_RADIUS>=stair.min.x&&touch.z+PLAYER_RADIUS>=stair.min.z&&
      touch.z-PLAYER_RADIUS<=stair.max.z,'same actual stair side overlaps the forward sweep');
  }
});

test('protected entry paths: ordinary T is still absent in formal canon and Huanglong story / separate ninefold controls remain guarded',t=>{
  const first=parseCanon(null), late={...first,beat:canonOrder.length};
  for(const state of [first,late])assert.equal(allowedCanonAbility('KeyT',state),false);
  assert.equal(resolveScenario('huanglong-mountain')?.id,'huanglong-mountain');
  assert.equal(resolveScenario('huanglong-west')?.id,'huanglong-west');
  assert.equal(pursuitKey('lotusBlink'),'KeyX');assert.equal(pursuitKey('lotusEscape'),'KeyX');
  const frame=new HuanglongLotusAim().frame, p=new PursuitControl();
  const q={stage:'lotusBlink',page:0,clock:2,elapsed:2};
  p.begin(q,frame);assert.equal(p.cast(q,[0,0]),false,'story still requires movement, aim and freshly observed open target');
  const pad=v(), actor=player(), core=new GaleNineFoldsCore(pad,level());
  assert.equal(core.glide('long',actor,0),false,'ninefold course still requires prior F then K');
  assert.ok(core.prepare(actor));assert.equal(core.glide('long',actor,0),false);
  assert.ok(core.spread(actor));assert.ok(core.glide('long',actor,0));
  for(let i=0;i<120;i++)core.tick(1/90,actor);
  close(-actor.position.z,15.25,'ninefold long motion');
  assert.ok(core.glide('long',actor,0));
  for(let i=0;i<120;i++)core.tick(1/90,actor);
  assert.equal(core.glide('long',actor,0),false,'third consecutive long glide still refuses');
  assert.equal(core.useCount,2);
});

test('the entry description, ledger, category hint and shipped manual describe the same range',()=>{
  const desc=resolveScenario('wind-thunder-test')?.reason??'';
  const ledger=techniqueLedger.find(a=>a.id==='wind-thunder-wing')?.limit??'';
  const hud=readFileSync('src/ui/NascentArsenalHud.ts','utf8');
  const manual=readFileSync('实机技能手册.md','utf8').split('\n').find(s=>s.startsWith('| 风雷翅 · 雷遁 |'))??'';
  for(const label of [desc,ledger,manual]){
    assert.match(label,/35\.2 米/);assert.match(label,/57\.2 米/);assert.doesNotMatch(label,/26\.4 米|44 米/);
  }
  assert.match(hud,/ordinaryWingHint/);
});
