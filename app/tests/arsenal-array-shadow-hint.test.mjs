import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildSync,transformSync} from 'esbuild';
import {Scene,Vector3} from 'three';

const check=process.env.QY_GAME_SOURCE??process.cwd(),req=createRequire(import.meta.url),m={exports:{}};
const names=['combat/CombatSystem','combat/EnemyManager','engine/Physics','world/WorldBuilder'];
const packed=buildSync({stdin:{contents:names.map(x=>'export * from "./src/'+x+'";').join('\n'),resolveDir:check,loader:'ts'},
  define:{'import.meta.env.MODE':'"production"','import.meta.env.PROD':'true','import.meta.env.DEV':'false'},
  bundle:true,platform:'node',format:'cjs',write:false,external:['three']});
new Function('module','require',packed.outputFiles[0].text)(m,req);
const {CombatSystem,EnemyManager,Physics,WorldBuilder}=m.exports;
const src=readFileSync(check+'/src/main.ts','utf8'),needle='    const formationControl=';
const start=src.indexOf(needle),end=src.indexOf('    const thunderCue=',start);
assert.ok(start>=0&&end>start);
const read=new Function('combat','p','combinedNascent','dynamicPractice',
  transformSync(src.slice(start,end)+'\nreturn formationControl?{...actionHints,V:formationControl}:actionHints;',{loader:'ts'}).code);
const allocate=()=>({Q:{name:'辟邪神雷'},F:{name:'验明',reason:'近身核实'}});
test('the original Yuan Ying arena shows the actual sword conflict and restoration during V → Y',t=>{
  const scene=new Scene(),world=new WorldBuilder(scene),en=new EnemyManager(scene,world,true,true),phy=new Physics(world),notes=[];
  const c=new CombatSystem(scene,world,en,{play(){}},s=>notes.push(s));t.after(()=>c.dispose());
  c.setProfile('nascent');c.enableThunderRecovery();c.setFormationDrill(true,false);c.setSplitLoadout(9,'sword');c.bindAimYaw(()=>0);
  const p={position:new Vector3(-42,world.ground(-42,476,26),476),velocity:new Vector3(),mode:'ground',
    yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0};
  const input={axes:()=>[0,0],down:()=>false,shift:false};
  const dt=1/90;let now=0;
  function step(){now+=dt;phy.update(dt,p,input,0,0,null,en.enemies);c.update(dt,now,p);en.update(dt,now,p,(d,e,k)=>c.receive(p,d,e,k));}
  const hint=()=>read(c,p,true,allocate);
  function until(want){for(let i=0;i<180&&c.formation.phase!==want;i++)step();assert.equal(c.formation.phase,want);}
  assert.equal(hint().Y,undefined);
  for(let i=0;i<72;i++)step();
  c.toggleLock(p);c.castFormation(p,0);assert.equal(c.formation.phase,'laying');
  assert.equal(hint().Y?.name,'阵剑占用');
  assert.match(hint().Y?.reason,/V 可中止/);
  until('armed');
  const qi=p.qi,stock=c.thunderCharges;
  assert.equal(c.castSwordShadows(p),false);assert.match(notes.at(-1),/暂不能分光/);
  assert.match(hint().Y?.reason,/V 收阵/);
  assert.deepEqual(hint().F,allocate().F);
  assert.deepEqual(hint().Q,allocate().Q);
  assert.equal(read(c,p,false,allocate).Y,undefined);
  assert.equal(p.qi,qi);assert.equal(c.thunderCharges,stock);
  c.castFormation(p,0);assert.equal(c.formation.phase,'recalling');assert.equal(c.castSwordShadows(p),false);
  assert.equal(hint().Y?.name,'真剑归袖');assert.doesNotMatch(hint().Y.reason,/V 收阵/);
  until('idle');assert.equal(hint().Y,undefined);
  assert.equal(c.castSwordShadows(p),true);for(let i=0;i<25;i++)step();
  assert.ok(p.qi<qi);assert.equal(c.thunderCharges,stock);
});
test('other routes, unrelated hints, and missing formation controls are not relabeled',()=>{
  const y={name:'凝火盾',reason:'等陪练发珠'},modes=()=>({Y:y});
  for(const phase of ['laying','armed','recalling','idle']){
    const c={formationControl:()=>({phase})};
    assert.equal(read(c,{},false,modes).Y,y);
    if(phase==='idle')assert.equal(read(c,{},true,modes).Y,y);
  }
  assert.equal(read({formationControl:()=>undefined},{},true,modes).Y,y);
  assert.equal(read({formationControl:()=>({phase:'armed'})},{},true,()=>undefined).Y,undefined);
});
