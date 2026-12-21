import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildSync} from 'esbuild';
import {Scene,Vector3} from 'three';

const source=process.env.QY_GAME_SOURCE||process.cwd();
const bundle=buildSync({stdin:{contents:[
 'export {ScenarioLab} from "./src/ui/ScenarioLab";',
 'export {SenseStatusHud} from "./src/ui/SenseStatusHud";',
 'export {searchAbilities} from "./src/data/abilitySearch";',
 'export {resolveScenario} from "./src/data/scenarioLab";',
 'export {allowedCanonAbility,parseCanon} from "./src/story/CanonRules";',
 'export {MentalPractice} from "./src/combat/MentalPractice";',
 'export {mentalTrial} from "./src/combat/MentalArts";',
 'export {WorldBuilder} from "./src/world/WorldBuilder";',
].join('\n'),resolveDir:source,loader:'ts'},loader:{'.css':'empty'},bundle:true,external:['three'],platform:'node',format:'cjs',write:false});
const mod={exports:{}};
new Function('module','require',bundle.outputFiles[0].text)(mod,createRequire(import.meta.url));
const {ScenarioLab,SenseStatusHud,searchAbilities,resolveScenario,allowedCanonAbility,parseCanon,MentalPractice,mentalTrial,WorldBuilder}=mod.exports;
const ids=q=>searchAbilities(q).map(x=>x.id);

test('F8 search maps the player’s 外发 wording to the same ranked cards as 外放',()=>{
 const pairs=[
  ['金丹期的神识外发','金丹期的神识外放','core-sense','结丹'],
  ['结丹期 Ｋ键外发神识','结丹期 K键外放神识','core-sense','结丹'],
  ['金丹期，神识·外发','金丹期，神识·外放','core-sense','结丹'],
  ['元婴期的神识外发','元婴期的神识外放','nascent-sense','元婴'],
  ['元婴 K键 外发 神识','元婴 K键 外放 神识','nascent-sense','元婴'],
  ['K键外发神识','K键外放神识','core-sense'],
  ['外发神识','外放神识','core-sense'],
  ['神识外发','神识外放','core-sense'],
 ];
 for(const [spoken,official,first,realm] of pairs){
  const rows=searchAbilities(spoken);
  assert.deepEqual(ids(spoken),ids(official),spoken);
  assert.equal(rows[0]?.id,first,spoken);
  assert.ok(rows.every(r=>(!realm||r.realm===realm)&&resolveScenario(r.id)?.drill));
 }
 assert.deepEqual(ids('神识外发'),['core-sense','nascent-sense','core-arsenal','nascent-arsenal']);
});
test('recognized spell names, realm filters, key semantics and negatives are unchanged',()=>{
 const known={
  金丹神识:['core-sense','core-teahouse-sense','core-fox-pursuit','core-arsenal'],
  元婴威压:['nascent-pressure','nascent-arsenal'],神识化形:['nascent-formed-sense'],
  金丹啼魂:['soul-beast-test'],天眼术:['spirit-eye-test','low-arts-test'],
  'T 风雷翅':['wind-thunder-test','core-arsenal','nascent-arsenal','bixie-thunder-test'],
  '第1184章':['second-soul-trial'],六丁天甲符:['six-ding-test'],
 };
 for(const [query,expected] of Object.entries(known))assert.deepEqual(ids(query),expected,query);
 for(const query of ['外发生活','外发威压','筑基神识外发','金丹威压','元婴 K键 威压','U键外发神识','金丹U键神识外发','全局透视',''])
  assert.deepEqual(ids(query),[],query);
});

class TestNode extends EventTarget{
 children=[]; attrs=new Map(); dataset={}; style={}; textContent=''; className=''; parentElement=null;
 open=false; disabled=false; hidden=false; value='';
 classList={add:k=>{this.className+=' '+k},contains:k=>this.className.split(/\s+/).includes(k)};
 constructor(tag){super();this.tagName=tag}
 append(...nodes){for(const n of nodes){this.children.push(n);n.parentElement=this}}
 replaceChildren(...nodes){for(const n of this.children)n.parentElement=null;this.children=[];this.append(...nodes)}
 remove(){const p=this.parentElement;if(p){p.children=p.children.filter(n=>n!==this);this.parentElement=null;}}
 setAttribute(k,v){this.attrs.set(k,String(v))}
 getAttribute(k){return this.attrs.get(k)??null}
 toggleAttribute(k,on){on?this.setAttribute(k,''):this.attrs.delete(k)}
 matches(s){
  return s==='button'?this.tagName==='button':s.startsWith('.')?this.classList.contains(s.slice(1)):
   s==='[data-preset]'?!!this.dataset.preset:
   s.includes('[aria-checked="true"]')?this.getAttribute('aria-checked')==='true'&&(!s.startsWith('button')||this.tagName==='button'):false;
 }
 querySelectorAll(s){return this.children.flatMap(n=>[...(n.matches(s)?[n]:[]),...n.querySelectorAll(s)])}
 querySelector(s){return this.querySelectorAll(s)[0]??null}
 contains(n){return n===this||this.children.some(c=>c.contains(n))}
 scrollIntoView(){}
 focus(){document.activeElement=this}
 get isConnected(){return document.body.contains(this)}
 showModal(){this.open=true}
 close(){this.open=false}
 click(){if(!this.disabled)this.dispatchEvent(evt('click',{detail:0}))}
 dispatchEvent(e){const ok=super.dispatchEvent(e);this['on'+e.type]?.call(this,e);return ok;}
}
const evt=(name,detail)=>Object.assign(new Event(name,{cancelable:true}),detail);
function fixture(t){
 const body=new TestNode('body'),w=new TestNode('window'),d={body,activeElement:body,pointerLockElement:null,touch:null,
  createElement:tag=>new TestNode(tag),querySelector:s=>body.querySelector(s),elementFromPoint(){return this.touch??body}};
 const globals={document:d,window:w,HTMLElement:TestNode,localStorage:{getItem(){throw Error('no reads')},setItem(){throw Error('no writes')}}};
 const previous=Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
 for(const [k,v] of Object.entries(globals))Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});
 t.after(()=>{for(const [k,v] of previous)v?Object.defineProperty(globalThis,k,v):delete globalThis[k]});
 const touch=(n,id=4)=>{
  d.touch=n;const p={pointerType:'touch',pointerId:id,clientX:25,clientY:40,isPrimary:true};
  n.dispatchEvent(evt('pointerdown',p));n.dispatchEvent(evt('pointerup',p));
  n.dispatchEvent(evt('click',{...p,detail:1}));
 };
 return {body,doc:d,win:w,touch};
}
test('actual F8 dialog finds the original rehearsal through Chinese composition, and starts only after a deliberate tap',t=>{
 const f=fixture(t),started=[],modal=[];
 const lab=new ScenarioLab({onStart:r=>started.push(r),onModal:a=>modal.push(a)});
 f.win.dispatchEvent(evt('keydown',{code:'F8',key:'F8'}));assert.ok(lab.active);
 const field=f.body.querySelector('.qy-lab-search'),start=f.body.querySelector('.qy-lab-start'),count=f.body.querySelector('.qy-lab-count');
 field.value='金丹期的神识外发';field.dispatchEvent(evt('input',{isComposing:true}));assert.deepEqual(started,[]);
 field.dispatchEvent(evt('compositionend',{}));
 assert.equal(lab.selection,'core-sense');assert.equal(count.textContent,'2 项可演练');
 assert.ok(f.body.querySelector('.qy-lab-guide'));assert.equal(start.disabled,false);
 assert.deepEqual(started,[]);f.touch(start);assert.equal(lab.active,false);
 assert.deepEqual(started,[resolveScenario('core-sense')]);
 f.body.querySelector('.qy-lab-trigger').click();assert.ok(lab.active);
 field.value='元婴期的神识外发';field.dispatchEvent(evt('input',{isComposing:false}));
 assert.equal(lab.selection,'nascent-sense');start.click();
 assert.deepEqual(started.map(x=>[x.id,x.profile]),[['core-sense','结丹'],['nascent-sense','元婴']]);
 assert.deepEqual(modal,[true,false,true,false]);lab.destroy();
});

const main=readFileSync(join(source,'src/main.ts'),'utf8');
const excerpt=(from,to)=>{
 const a=main.indexOf(from),b=main.indexOf(to,a+from.length);assert.ok(a>=0&&b>a,from);return main.slice(a,b);
};
const invokeCore=new Function('mental','p','camera','key',
 excerpt('    if(mental){\n      if(key===\'KeyK\')mental.sense','    if(spirit){\n      if(key===\'KeyB\')spirit.toggle'));
const canSurvey=new Function('episodeStage','AnimatedMilestones','isolated','surveyArena','atlasMode','combat',
 excerpt('  const afterNascentRite=', '  const canSurvey=')+'return nascentAccess();');
test('existing rehearsal unlock boundary: Gold Core local or combined, not Yuan Ying U or a gift to the formal archive',()=>{
 assert.equal(mentalTrial(resolveScenario('core-sense')?.id),'core-sense');
 for(const id of ['core-arsenal','core-combat','e077-return','e119-censer','foundation'])assert.equal(mentalTrial(resolveScenario(id)?.id),null);
 assert.match(main,/combinedArsenal\s*=\s*trial\?\.id==='core-arsenal'\|\|trial\?\.id==='nascent-arsenal'/);
 assert.match(main,/combinedNascent\?'nascent-sense':'core-sense'/);
 assert.match(main,/if\(isolated\)return;\s*try\{\s*const stats=JSON\.parse\(localStorage\.getItem/);
 assert.match(main,/function savePlayer\(\)\{\s*if\(isolated\)return;/);
 class Stage{constructor(ready){this.nascentSurveyReady=ready}}
 assert.equal(canSurvey(null,Stage,true,false,false,{profile:'core'}),false);
 assert.equal(canSurvey(null,Stage,true,true,false,{profile:'nascent'}),true);
 assert.equal(canSurvey(new Stage(false),Stage,true,false,false,{profile:'mortal'}),false);
 assert.equal(canSurvey(new Stage(true),Stage,true,false,false,{profile:'mortal'}),true);
 assert.equal(canSurvey(null,Stage,true,false,false,{profile:'nascent'}),false);
 for(const beat of [0,35,38,121])for(const key of ['KeyK','KeyU'])assert.equal(allowedCanonAbility(key,{...parseCanon(null),beat}),false);
});

test('Gold Core K/touch probes and focuses: direction then realm, 26m boundary, F near, ward and U cannot reveal or hurt',t=>{
 // Build real terrain before installing the input-only test DOM.
 const scene=new Scene(),world=new WorldBuilder(scene,false,'mountain'),notes=[];
 const altScene=new Scene(),altWorld=new WorldBuilder(altScene,false,'mountain');
 const dom=fixture(t);
 const origin=new Vector3(-42,world.ground(-42,466,26),466),p={position:origin.clone(),mode:'ground',health:100,qi:82},camera={yaw:0};
 const sense=new MentalPractice(scene,world,origin,mentalTrial(resolveScenario('core-sense').id),text=>notes.push(text));
 const [hidden,warded,far]=sense.witnesses;
 function act(code){invokeCore(sense,p,camera,code);}
 const hud=new SenseStatusHud(dom.body,k=>k==='cancel'?sense.clear(true):act('Key'+k));hud.paint(sense.readout(p));
 const apply=dom.body.querySelector('.qy-sense-button');
 function step(seconds){for(let i=0;i<Math.ceil(seconds*60);i++)sense.tick(p,1/60,camera.yaw);hud.paint(sense.readout(p));}
 function face(target){camera.yaw=Math.atan2(target.x-p.position.x,p.position.z-target.z);}
 function approach(distance){
  for(let i=0;p.position.distanceTo(hidden.place)>distance&&i<210;i++){
   p.position.x+=Math.sin(camera.yaw)*.085;p.position.z-=Math.cos(camera.yaw)*.085;
   p.position.y=world.ground(p.position.x,p.position.z,origin.y+2);sense.tick(p,1/60,camera.yaw);
  }
  assert.ok(p.position.distanceTo(hidden.place)<=distance);
 }
 assert.match(apply.textContent,/探查/);assert.equal(sense.field.reach,26);assert.ok(far.place.distanceTo(origin)>26);
 act('KeyU');assert.equal(sense.active,false);assert.equal(sense.remotePressure,undefined);
 assert.equal(sense.selectRemote(hidden.focusId,p).ok,false);
 dom.touch(apply);step(.55);
 const first=sense.readout(p);
 assert.equal(first.phase,'sweep');assert.equal(first.title,'中距气息');assert.match(first.detail,/^左前/);
 assert.deepEqual(sense.field.state.signals.map(s=>s.discernedRealm),[undefined]);
 assert.deepEqual(sense.observed.map(x=>x.id),[hidden.id]);assert.ok(sense.witnesses.every(x=>!x.mesh.root.visible));
 act('KeyF');assert.equal(sense.completed,false);
 face(hidden.place);
 act('KeyK');step(.42);assert.equal(sense.field.state.phase,'focus');
 approach(4.7);if(!sense.field.active){act('KeyK');step(.27);act('KeyK');}
 step(.8);assert.match(sense.readout(p).detail,/筑基/);assert.equal(sense.canVerify(p),false);
 approach(1.65);hud.paint(sense.readout(p));assert.equal(sense.readout(p).title,'可近察');
 assert.match(apply.textContent,/验明/);dom.touch(apply,7);
 assert.equal(sense.completed,true);assert.deepEqual(sense.witnesses.map(a=>a.mesh.root.visible),[true,false,false]);
 assert.match(notes.at(-1),/不改变正式存档/);
 p.position.copy(origin);
 const second=new MentalPractice(altScene,altWorld,origin,'core-sense',()=>{});
 const tick=(sec)=>{for(let i=0;i<Math.ceil(sec*60);i++)second.tick(p,1/60,camera.yaw);};
 camera.yaw=Math.PI;second.sense(p,camera.yaw);tick(2.77);assert.equal(second.field.state.obstruction,null);
 assert.equal(second.readout(p).title,'未察觉气息');
 second.clear();face(warded.place);second.sense(p,camera.yaw);tick(.16);second.sense(p,camera.yaw);tick(.62);
 assert.equal(second.readout(p).title,'触到禁制');assert.equal(second.field.state.obstruction,'ward');
 assert.ok(!second.field.state.signals.some(x=>x.live));assert.equal(second.verify(p),false);
 assert.equal(warded.mesh.root.visible,false);assert.equal(p.health,100);assert.equal(p.qi,82);
 console.log('[gold-core-receipt] '+JSON.stringify({cast:first.title,direction:first.detail,farMetres:+far.place.distanceTo(origin).toFixed(2),range:26,verified:1,ward:'触到禁制',empty:'未察觉气息',remotePressure:false}));
});
