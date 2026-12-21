import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildSync,transformSync} from 'esbuild';
import {Scene,Vector3} from 'three';
const game=process.env.QY_GAME_SOURCE??process.cwd(),m={exports:{}};
const pack=buildSync({stdin:{contents:'export {CombatSystem} from "./src/combat/CombatSystem"; export {EnemyManager} from "./src/combat/EnemyManager";',
  resolveDir:game,loader:'ts'},define:{'import.meta.env.MODE':'"production"','import.meta.env.DEV':'false','import.meta.env.PROD':'true'},
  bundle:true,platform:'node',format:'cjs',write:false,external:['three']});
new Function('module','exports','require',pack.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));
const {CombatSystem,EnemyManager}=m.exports;
const src=readFileSync(game+'/src/main.ts','utf8');
const from=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return src.slice(i,j);};
const toCode=x=>transformSync(x,{loader:'ts'}).code;
const hint=new Function('formationDrill','combat','trial',toCode(from('    const formationCue=','    const formationControl=')+'\nreturn formationCue;'));
const cast=new Function('story','p','interactables','savePlayer','combat','enemies','travel','animator',toCode(
  "switch('KeyF'){"+from("      case 'KeyF':{\n        if(story.interact(p))","      case 'KeyR':")+"}"));
function fixture(t,realm,combined){
  const scene=new Scene(),w={ground:()=>0,terrain:()=>0,surface:()=>'stone',ripple(){},colliders:[]},en=new EnemyManager(scene,w,false);
  const c=new CombatSystem(scene,w,en,{play(){}},()=>{});c.setProfile(realm);if(combined)c.setFormationDrill(true);
  const p={position:new Vector3(),velocity:new Vector3(),mode:'ground',yaw:0,health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100,invulnerable:0};
  t.after(()=>c.dispose());let now=0;
  const go=()=>cast({interact:()=>false},p,{interact:()=>false},()=>assert.fail('save touched'),c,en,{},{});
  const step=s=>{const dt=1/90;for(let n=0;n<Math.round(s/dt);n++)c.update(dt,now+=dt,p);};
  return {c,p,go,step};
}
test('ordinary Yuan Ying F displays actual parked, partial, launched, and settled counts, then clears',t=>{
  const {c,go,step}=fixture(t,'nascent',false),read=()=>hint(false,c,{id:'nascent-combat'});
  assert.equal(read(),undefined);
  go();assert.equal(c.projectiles.length,72);
  assert.equal(read(),'列剑 · 六列 72 口');
  step(.85);assert.match(read(),new RegExp('^列剑 '+c.volley.fired+'/72 '));
  assert.ok(c.volley.fired>0&&c.volley.fired<72);
  step(.9);assert.equal(c.volley.fired,72);
  assert.match(read(),new RegExp('^列剑 72/72 .*在途'+(72-c.volley.stops-c.volley.hits-c.volley.misses)+'$'));
  step(3.7);assert.equal(c.volley.misses+c.volley.stops+c.volley.hits,72);
  assert.match(read(),new RegExp('^列剑 72/72 .*落空'+c.volley.misses+'$'));
  step(1.5);assert.equal(read(),undefined);
  c.reset();assert.equal(read(),undefined);
});
test('the new row cannot leak to other F8 routes; combined V keeps its own cue through all step phases',t=>{
  const n=fixture(t,'nascent',false);n.go();
  for(const id of ['nascent-arsenal','core-combat','nascent-sense','huanglong-west',null])assert.equal(hint(false,n.c,id&&{id}),undefined);
  const other=fixture(t,'core',false);other.go();assert.equal(hint(false,other.c,{id:'core-combat'}),undefined);
  const v=fixture(t,'nascent',true),read=()=>hint(true,v.c,{id:'nascent-arsenal'});
  v.c.castFormation(v.p,0);assert.match(read(),/飞剑出袖/);
  v.step(.72);assert.match(read(),/落剑 .*尚未结阵/);
  v.step(.7);assert.match(read(),/金丝已结/);
  v.c.castFormation(v.p,0);assert.match(read(),/金丝已收/);
  v.step(.7);assert.equal(read(),'大庚归袖 · 未触敌 · 0伤');
  for(const id of ['nascent-combat','core-combat','nascent-sense','huanglong-west',null])
    assert.equal(hint(false,v.c,id&&{id}),undefined);
  v.step(2.5);assert.equal(read(),undefined);
});
