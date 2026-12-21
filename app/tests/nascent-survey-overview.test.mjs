import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import {Box3,Ray,Scene,Vector3} from 'three';

const game=process.env.QY_GAME_SOURCE||process.cwd();
const output=buildSync({stdin:{contents:[
  'export {InputManager} from "./src/engine/InputManager";',
  'export {NascentSurveyGame} from "./src/combat/NascentSurveyGame";',
  'export {MentalPractice} from "./src/combat/MentalPractice";',
  'export {PressureFocus} from "./src/combat/PressureFocus";',
  'export {WorldBuilder} from "./src/world/WorldBuilder";',
  'export {resolveScenario} from "./src/data/scenarioLab";',
].join('\n'),resolveDir:game,loader:'ts'},
  loader:{'.css':'empty'},bundle:true,platform:'node',format:'cjs',external:['three'],write:false});
const mod={exports:{}};
new Function('module','require',output.outputFiles[0].text)(mod,createRequire(import.meta.url));
const {InputManager,NascentSurveyGame,MentalPractice,PressureFocus,WorldBuilder,resolveScenario}=mod.exports;
const read=p=>readFileSync(path.join(game,p),'utf8');
const main=read('src/main.ts'),hudSrc=read('src/ui/HUD.ts');
const excerpt=(txt,a,b)=>{
  const start=txt.indexOf(a),end=txt.indexOf(b,start+a.length);
  assert.ok(start>=0&&end>start,a);
  return txt.slice(start+a.length,end);
};
// Exact production routing and modal predicates (not a stand-in keyboard router).
const surveyAction=new Function('survey','sound','key',excerpt(main,'  function action(key:string){','    if(lab.active||atlasUI?.active'));
const batch=new Function('survey','input','action',excerpt(main,'    storyAge();\n    const wasSurveying','    if(survey?.view.active){').replace(/^/,'const wasSurveying'));
const gateFactory=new Function('episodeStage','AnimatedMilestones','isolated','surveyArena','atlasMode','combat','p','face','hud','atlasUI','lab','story',
  'const afterNascentRite='+excerpt(main,'  const afterNascentRite=','  function openSurvey()')+'\nreturn {canSurvey,nascentAccess};');
const exactMapHandler=new Function('atlas','return '+excerpt(hudSrc,'    this.offM=','    window.addEventListener(\'keydown\',this.offM,true);').trim().replace(/;$/,''));
assert.match(main,/const pauseDrills=\(\)=>\{\s*survey\?\.cancel\(\);/);
assert.match(main,/\bmodal=\(active:boolean\)=>\{input\.setCustom\(active\);[^\n]+if\(active\)pauseDrills\(\)/);
assert.match(main,/window\.addEventListener\('blur',\(\)=>\{combat\.guard\(false\);combat\.cancelInput\(\);pauseDrills\(\)/);

class Node {
  local=[]; children=[]; parent=null; hidden=false; disabled=false; attrs=new Map();dataset={}; className='';textContent='';
  style={setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}};
  tags=new Set(); captured=new Set();
  classList={
    contains:k=>this.tags.has(k)||this.className.split(/\s+/).includes(k),
    add:(...ks)=>ks.forEach(k=>this.tags.add(k)),remove:(...ks)=>ks.forEach(k=>this.tags.delete(k)),
    toggle:(k,force)=>{const on=force??!this.classList.contains(k);if(on)this.tags.add(k);else this.tags.delete(k);return on;},
  };
  constructor(tag='node'){this.tagName=tag.toUpperCase()}
  addEventListener(type,cb,opt){this.local.push({type,cb,cap:opt===true||!!opt?.capture,once:!!opt?.once});}
  removeEventListener(type,cb,opt){this.local=this.local.filter(x=>!(x.type===type&&x.cb===cb&&x.cap===(opt===true||!!opt?.capture)));}
  fire(e,cap){
    for(const o of [...this.local]){
      if(o.type!==e.type||o.cap!==cap||e.halted)continue;
      if(o.once)this.local.splice(this.local.indexOf(o),1);
      o.cb.call(this,e);
    }
  }
  dispatchEvent(e){e.target??=this;this.fire(e,true);this.fire(e,false);return !e.defaultPrevented;}
  setAttribute(k,v){this.attrs.set(k,String(v))}
  getAttribute(k){return this.attrs.get(k)??null}
  hasAttribute(k){return this.attrs.has(k)}
  removeAttribute(k){this.attrs.delete(k)}
  append(...ls){for(const x of ls){x.parent=this;this.children.push(x)}}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}
  get lastElementChild(){return this.children.at(-1)}
  getContext(){return null} // test has no 2D paint or WebGL surface
  matches(sel){return !!this.editable&&sel.includes('input')}
  closest(sel){for(let n=this;n;n=n.parent)if(sel==='button'&&n.tagName==='BUTTON')return n;return null;}
  contains(child){for(let n=child;n;n=n.parent)if(n===this)return true;return false}
  focus(){document.activeElement=this}
  click(){emit(this,event('click',{target:this,detail:0}));}
  setPointerCapture(id){this.captured.add(id)}
  hasPointerCapture(id){return this.captured.has(id)}
  getBoundingClientRect(){return (this.classList.contains('qy-survey-top')?{bottom:61}:this.classList.contains('qy-survey-base')?{top:innerHeight-100}:{left:0,top:0,right:innerWidth,bottom:innerHeight})}
}
function event(type,extras={}){return {type,defaultPrevented:false,halted:false,stopBubble:false,detail:0,button:0,
  preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.halted=true;this.stopBubble=true},stopPropagation(){this.stopBubble=true},
  ...extras};}
function emit(node,e){
  e.target??=node;const path=[];for(let n=node;n;n=n.parent)path.push(n);
  if(!path.includes(window))path.push(window);
  for(const n of [...path].reverse()){n.fire(e,true);if(e.stopBubble)return;}
  for(const n of path){n.fire(e,false);if(e.stopBubble)return;}
}
const v=(...xyz)=>new Vector3(...xyz);
const baseWorld=new WorldBuilder(new Scene());
class AnimatedMilestones{constructor(ready){this.nascentSurveyReady=ready}}
function fixture(t,{coarse=false,atlasEnabled=false}={}){
  const restore=new Map();
  function global(k,val){const old=Object.getOwnPropertyDescriptor(globalThis,k);restore.set(k,old);Object.defineProperty(globalThis,k,{value:val,writable:true,configurable:true});}
  const w=new Node('window'),d=new Node('document'),body=new Node('body');d.append(body);
  const timers=new Set();
  w.setTimeout=(fn,ms)=>{const id=setTimeout(fn,ms).unref();timers.add(id);return id};
  d.body=body;d.hidden=false;d.pointerLockElement=null;
  d.createElement=tag=>new Node(tag);d.querySelector=s=>s.includes('dialog.qy-lab')&&d.dialogOpen?{}:null;
  d.elementFromPoint=()=>d.touchHit??body;
  global('window',w);global('document',d);global('innerWidth',coarse?390:1000);global('innerHeight',coarse?780:652);
  global('matchMedia',q=>({matches:q.includes('pointer: coarse')&&coarse}));
  global('ResizeObserver',class{observe(){}disconnect(){}});
  let writes=0;
  global('localStorage',{getItem(){throw Error('unexpected storage read')},setItem(){writes++;throw Error('unexpected storage write')}});
  const hud={hidden:false,faceActive:false,mapOpen:false,calls:[],expand(x){this.mapOpen=x;this.calls.push(x)}};
  const atlas={opened:false,count:0,active(){return this.opened},toggle(){this.opened=!this.opened;this.count++}};
  w.addEventListener('keydown',exactMapHandler.call(hud,atlasEnabled?atlas:undefined),true);
  const canvas=new Node('canvas');body.append(canvas);
  const input=new InputManager(canvas,()=>{});
  const scene=new Scene(),world={
    terrain:baseWorld.terrain.bind(baseWorld),ground:baseWorld.ground.bind(baseWorld),
    surface:baseWorld.surface.bind(baseWorld),colliders:[...baseWorld.colliders],worldEdge:baseWorld.worldEdge,
    waterLevel:baseWorld.waterLevel,region:baseWorld.region,canon:baseWorld.canon,
  };
  const p={position:v(-42,world.ground(-42,466,26),466),velocity:v(),yaw:0,mode:'ground',qi:96,health:100,maxHealth:100,stamina:88};
  const at=v(-970,world.terrain(-970,441.2),441.2);
  const local=new MentalPractice(scene,world,p.position,'nascent-sense',()=>{},true);
  const far=new MentalPractice(scene,world,at,'nascent-pressure',()=>{},true);
  // The fixture's ordinary roof blocks the direct look ray to the
  // witness. It has no spiritual seal and should not hide the marker.
  const roofY=Math.max(...far.witnesses.map(w=>w.place.y))+3.4;
  const roof={box:new Box3(v(at.x-6,roofY,at.z-10),v(at.x+6,roofY+.6,at.z+4)),climbable:false};
  world.colliders.push(roof);
  const normal=[],played=[],closePositions=[];
  const registry={id:'wood-guardian',at:p.position.clone().add(v(0,0,-10)),realm:'元婴',identity:{},signature:'机关',resists:true,height:1.35};
  const face={active:false},lab={active:false},story={active:false},combat={profile:'nascent'};
  const atlasView={get active(){return atlas.opened}};
  const args=[true,true,atlasEnabled,combat,p,face,hud,atlasEnabled?atlasView:null,lab,story];
  const makeGate=(episode=null)=>gateFactory(episode,AnimatedMilestones,...args);
  let engaged=makeGate();
  const pause=()=>{survey.cancel();input.clear()};
  w.addEventListener('blur',pause);
  function surveyGame(){
    return new NascentSurveyGame({parent:body,world,player:p,yaw:()=>0,practice:[local,null,far],actors:()=>[registry],
      requestOpen:()=>open(),onClose:last=>{
        closePositions.push(last?.toArray()??null);
        input.setCustom(!!(face.active||hud.mapOpen||atlas.opened||lab.active||story.active));
      },
      play:(k,g)=>played.push([k,g]),
    });
  }
  function open(){
    survey.view.available(engaged.canSurvey());
    if(!engaged.canSurvey()||!survey.view.open())return false;
    input.setCustom(true);return true;
  }
  function key(code,mods={}){
    const e=event('keydown',{code,target:d.activeElement??body,...mods});emit(e.target,e);return e;
  }
  function up(code){emit(d.activeElement??body,event('keyup',{code}));}
  function tap(code,mods={}){const e=key(code,mods);up(code);return e;}
  function frame(dt=0){
    const action=k=>{if(survey.view.active)surveyAction(survey,{play:(name,gain)=>played.push([name,gain])},k);else normal.push(k);};
    batch(survey,input,action);
    if(!survey.view.active)return;
    if(!engaged.canSurvey()){survey.cancel();return;}
    for(const q of [local,far])q.tick(p,dt,0);
    survey.tick(dt);survey.view.step(dt,k=>input.down(k));
  }
  const survey=surveyGame();
  t.after(()=>{
    for(const id of timers)clearTimeout(id);
    try{survey.view.dispose();local.clear();far.clear();local.root.removeFromParent();far.root.removeFromParent();}
    finally{for(const [k,old]of restore)old?Object.defineProperty(globalThis,k,old):delete globalThis[k];}
  });
  const f={w,d,body,hud,atlas,input,world,p,local,far,roof,normal,played,closePositions,registry,face,lab,story,combat,
    args,makeGate,selectGate:g=>{engaged=g},survey,view:survey.view,key,up,tap,frame,open,pause,writes:()=>writes};
  return f;
}
const visible=(view,pred)=>[...view.marks.values()].find(o=>o.visible&&!o.node.hidden&&pred(o.trace,o));
const camera=v=>({p:v.orbit.camera.position.toArray(),q:v.orbit.camera.quaternion.toArray(),f:v.orbit.focus.toArray(),yaw:v.orbit.yaw,pitch:v.orbit.pitch,d:v.orbit.distance});
const physical=f=>JSON.stringify({player:f.p,shape:f.world.colliders.map(o=>[o.box.min,o.box.max,o.climbable]),sites:[f.local,f.far].map(g=>g.witnesses.map(x=>x.place.toArray()))});
const resultBefore=(f)=>{
  const far=visible(f.view,t=>t.id.startsWith('2/'));assert.ok(far,'actual distant witness projected in the current world');
  return far;
};
function pointer(f,o,type,id,{x=300,y=640,time=100}={}){
  f.d.touchHit=o;const e=event(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,timeStamp:time,target:o});emit(o,e);return e;
}
function touch(f,o,id){
  pointer(f,o,'pointerdown',id,{time:200});
  return pointer(f,o,'pointerup',id,{time:300});
}
function snapEq(a,b){assert.deepEqual(a,b)}
test('M is one survey-only native key code: pan, release, jump once to existing world overview, then pan or zoom normally',t=>{
  const f=fixture(t);assert.ok(f.open());
  assert.equal(f.view.orbit.focus.x,f.p.position.x);assert.equal(f.view.orbit.focus.z,f.p.position.z);
  assert.equal(f.view.orbit.distance,54);
  const baseline=physical(f);
  f.key('KeyW');f.frame(.065);const away=f.view.orbit.focus.clone();
  assert.ok(away.z<f.p.position.z-1);
  f.up('KeyW');
  assert.equal(f.tap('KeyM').defaultPrevented,true,'M is the live survey shortcut, not an ignored key');
  f.frame(.016);
  assert.deepEqual([f.view.orbit.focus.x,f.view.orbit.focus.z,f.view.orbit.yaw],[0,0,0]);assert.ok(f.view.orbit.distance>2800);
  const full=camera(f.view);assert.equal(f.input.down('KeyM'),false);
  assert.equal(f.view.overview.getAttribute('aria-keyshortcuts'),'M');
  assert.equal(f.hud.mapOpen,false);assert.deepEqual(f.hud.calls,[]);

  f.key('KeyD');f.frame(.065);f.up('KeyD');assert.ok(f.view.orbit.focus.x>30);
  const moved=camera(f.view);
  f.tap('KeyM',{repeat:true});f.frame(.016);snapEq(camera(f.view),moved);
  const chord=f.tap('KeyM',{ctrlKey:true});assert.equal(chord.defaultPrevented,false);
  f.frame(.016);snapEq(camera(f.view),moved);
  f.tap('KeyM');f.frame(.016);snapEq(camera(f.view),full);
  assert.equal(physical(f),baseline);assert.equal(f.writes(),0);
});
test('keyboard overview and the existing touch button share a one-shot view; portrait still fits the current world',t=>{
  const f=fixture(t,{coarse:true});assert.ok(f.open());
  const before=physical(f);
  f.tap('KeyM');f.frame();
  const pose=camera(f.view);
  assert.ok(pose.d>5000);
  for(const x of [-f.world.worldEdge,f.world.worldEdge])for(const z of [-f.world.worldEdge,f.world.worldEdge]){
    const ndc=v(x,f.world.terrain(x,z),z).project(f.view.orbit.camera);assert.ok(Math.abs(ndc.x)<.90&&Math.abs(ndc.y)<.90,ndc.toArray());
  }
  f.view.close();assert.ok(f.open());
  assert.equal(touch(f,f.view.overview,3).defaultPrevented,true);
  f.frame();snapEq(camera(f.view),pose);
  f.tap('KeyM');f.frame();snapEq(camera(f.view),pose);
  f.view.orbit.zoom(.72);f.frame();assert.ok(f.view.orbit.distance<pose.d);
  assert.equal(physical(f),before);assert.equal(f.writes(),0);
});
test('after M, a fresh tap on a real west-mill witness and U reaches that witness only; a ward and distant lost view cannot receive it',t=>{
  const f=fixture(t);const before=physical(f);assert.ok(f.open());
  f.tap('KeyM');f.frame();
  const target=resultBefore(f);
  const ward=visible(f.view,t=>t.kind==='ward');
  assert.ok(ward);ward.node.click();
  assert.equal(f.view.power.disabled,true);f.tap('KeyU');f.frame();
  assert.equal(f.local.remotePressure.current,null);assert.equal(f.far.remotePressure.current,null);
  const point=target.trace.at.clone().add(v(0,target.trace.height??1,0)),eye=f.view.orbit.camera.position;
  const roofHit=new Ray(eye,point.clone().sub(eye).normalize()).intersectBox(f.roof.box,v());
  assert.ok(roofHit&&roofHit.distanceTo(eye)<point.distanceTo(eye),'ordinary geometry blocks the optical ray but not the spiritual signal');
  const det=target.trace.at.distanceTo(f.p.position);
  assert.ok(det>800);assert.doesNotMatch(target.node.getAttribute('aria-label'),/炼气|筑基|结丹|元婴|近处低阶/);
  target.node.click();assert.equal(f.view.power.disabled,false);
  f.tap('KeyU');f.frame();
  const lease=f.far.remotePressure.current;
  assert.ok(lease,'actual PressureFocus lease after overview');
  assert.equal('2/'+lease.id,target.trace.id);assert.equal(lease.state,'press-down');
  assert.equal(f.local.remotePressure.current,null);
  for(let i=0;i<7;i++)f.frame(.05);
  const witness=f.far.witnesses.find(x=>x.focusId===lease.id);
  assert.ok(lease.down>.5);assert.equal(witness.response,'press-down');
  t.diagnostic(JSON.stringify({metres:Math.round(det),ordinaryOccluded:true,screeningProtected:true,actualRemotePose:witness.response,oneTarget:true,playerUnchanged:physical(f)===before}));
  f.pause();
  assert.equal(f.view.active,false);assert.equal(f.far.remotePressure.current,null);
  assert.equal(witness.response,'none');assert.equal(physical(f),before);assert.equal(f.writes(),0);
  assert.ok(f.open());f.tap('KeyM');f.frame();
  const lost=resultBefore(f);lost.node.click();
  f.view.orbit.start(f.p.position,0);f.tap('KeyU');f.frame();
  assert.equal(f.far.remotePressure.current,null,'use new projection, not stale target');
});
test('holding a touch over pressure across M, resize, or blur does not cast; a new clean press still does',t=>{
  const f=fixture(t,{coarse:true});assert.ok(f.open());
  f.tap('KeyM');f.frame();
  resultBefore(f).node.click();
  assert.equal(f.view.power.disabled,false);
  pointer(f,f.view.power,'pointerdown',10);
  f.tap('KeyM');f.frame();
  pointer(f,f.view.power,'pointerup',10,{time:220});
  assert.equal(f.far.remotePressure.current,null,'overview invalidates the old pointer transaction');
  pointer(f,f.view.power,'pointerdown',11);
  f.w.dispatchEvent(event('resize'));
  f.frame();
  pointer(f,f.view.power,'pointerup',11,{time:220});
  assert.equal(f.far.remotePressure.current,null,'rotation or viewport resize similarly invalidates');
  touch(f,f.view.power,12);
  assert.ok(f.far.remotePressure.current);
  f.w.dispatchEvent(event('blur'));
  assert.equal(f.view.active,false);assert.equal(f.far.remotePressure.current,null);assert.equal(f.input.axes().join(','),'0,0');
  assert.deepEqual(f.input.consume(),[]);assert.equal(f.writes(),0);
});
test('mortal and core gates stay closed; outside M remains map/atlas, and leaving survey does not replay a queued M, Q, or held move',t=>{
  const f=fixture(t);
  const wrong=resolveScenario('core-combat');
  assert.equal(wrong.profile,'结丹');
  for(const profile of ['mortal','core','foundation','legacy']){
    f.combat.profile=profile;
    assert.equal(f.makeGate().nascentAccess(),false);assert.equal(f.open(),false);
  }
  f.combat.profile='core';
  assert.equal(f.makeGate(new AnimatedMilestones(false)).canSurvey(),false);
  assert.equal(f.makeGate(new AnimatedMilestones(true)).canSurvey(),true);
  const noRemote=new PressureFocus(()=>[{id:'x',at:v(),realm:'炼气'}],'结丹');
  assert.deepEqual(noRemote.targets(),[]);assert.equal(noRemote.selectRemote('x',f.p).ok,false);
  assert.equal(f.tap('KeyM').defaultPrevented,true);f.frame();
  assert.deepEqual(f.hud.calls,[true]);assert.deepEqual(f.normal,[]);
  assert.equal(f.open(),false,'normal map blocks entry');
  f.tap('Escape');f.frame();assert.deepEqual(f.hud.calls,[true,false]);
  f.combat.profile='nascent';assert.ok(f.open());
  const before=physical(f);
  f.key('KeyW');f.frame(.06);
  f.tap('Escape');f.tap('KeyM');f.tap('KeyQ');f.frame();
  assert.equal(f.view.active,false);assert.deepEqual(f.input.consume(),[]);
  assert.deepEqual(f.normal,[]);assert.deepEqual(f.hud.calls,[true,false]);assert.equal(f.input.down('KeyW'),false);
  assert.equal(physical(f),before);
  f.tap('KeyM');assert.deepEqual(f.hud.calls,[true,false,true]);
  assert.equal(f.writes(),0);
});
test('atlas continues to own M outside the survey and an open F8 modal declines raw M',t=>{
  const f=fixture(t,{atlasEnabled:true});
  f.tap('KeyM');assert.equal(f.atlas.count,1);assert.equal(f.atlas.active(),true);
  assert.equal(f.open(),false);
  f.tap('Escape');assert.equal(f.atlas.count,2);assert.equal(f.atlas.active(),false);
  assert.ok(f.open());
  touch(f,f.view.overview,42);f.frame();
  resultBefore(f).node.click();f.tap('KeyU');f.frame();
  assert.ok(f.far.remotePressure.current);
  // Main's modal hook sets custom first, then does pauseDrills() / cancel.
  f.lab.active=true;f.d.dialogOpen=true;f.input.setCustom(true);f.survey.cancel();
  assert.equal(f.view.active,false);assert.equal(f.far.remotePressure.current,null);assert.equal(f.input.custom,true);
  const eventM=f.tap('KeyM');f.frame();
  assert.equal(eventM.defaultPrevented,false);assert.equal(f.atlas.count,2);
  assert.deepEqual(f.normal,[]);assert.equal(f.open(),false);
});

for(const coarse of [false,true]){
  test(`${coarse?'portrait touch':'keyboard'}: overview → follow → switch → press in one render interval uses the new visible roster`,t=>{
    const f=fixture(t,{coarse}),before=physical(f);let pointerId=100;
    const button=(key,node)=>coarse?touch(f,node,pointerId++):f.tap(key);
    assert.ok(f.open());button('KeyM',f.view.overview);f.frame();
    const roster=f.view.cycle.slice();
    const last=roster.at(-1);
    assert.equal(last,'2/nascent-pressure:3');
    for(const _ of roster){button('KeyF',f.view.next);f.frame();}
    assert.equal(f.view.chosen,last);

    // Do not render in between any of these commands. The old roster
    // wrapped to the body area and U properly refused that offscreen target.
    button('KeyR',f.view.follow);button('KeyF',f.view.next);button('KeyU',f.view.power);f.frame();
    assert.equal(f.view.orbit.distance,22);
    assert.equal(f.view.chosen,'2/nascent-pressure:4');
    const lease=f.far.remotePressure.current;
    assert.equal('2/'+lease?.id,f.view.chosen);
    assert.equal(lease.state,'resisted','same realm can resist; the fix is not a pressure buff');
    assert.equal(f.local.remotePressure.current,null);
    assert.equal(f.view.status.textContent,'目标抗住 · 未受压制');
    assert.equal(physical(f),before);assert.equal(f.writes(),0);
  });
}

test('R reframing cancels a held pressure pointer; a fresh U can still suppress exactly the chosen witness',t=>{
  const f=fixture(t,{coarse:true});assert.ok(f.open());
  f.tap('KeyM');f.frame();
  const actor=resultBefore(f);actor.node.click();
  const overview=f.view.orbit.distance;
  pointer(f,f.view.power,'pointerdown',23);
  f.tap('KeyR');f.frame();
  assert.ok(f.view.orbit.distance<overview/10,'camera actually switched to the selected witness');
  pointer(f,f.view.power,'pointerup',23,{time:205});
  assert.ok(!f.far.remotePressure.current,'release from the old camera must not cast');
  assert.equal(f.view.chosen,actor.trace.id,'maintain the intentional selection');
  f.tap('KeyU');f.frame();
  assert.equal('2/'+f.far.remotePressure.current?.id,actor.trace.id,'fresh U remains effective');
  assert.equal(f.local.remotePressure.current,null);
  assert.equal(f.writes(),0);
});

test('a held pressure gesture cannot cross a wheel round-trip even if the final lens is identical',t=>{
  const f=fixture(t);assert.ok(f.open());const v=f.view;
  f.tap('KeyM');f.frame();resultBefore(f).node.click();f.tap('KeyR');f.frame();
  const cast=(type,id)=>pointer(f,v.power,type,id,{x:180,y:300});
  const wheel=dy=>emit(v.root,event('wheel',{deltaY:dy,clientX:180,clientY:300}));
  const start=camera(v);
  cast('pointerdown',23);wheel(-80);assert.ok(v.orbit.distance<start.d);wheel(80);f.frame();
  assert.equal(v.orbit.distance,start.d);
  cast('pointerup',23);assert.equal(!!f.far.remotePressure.current,false);
  // No zoom applied: a clean, intentional stationary pressure is still valid.
  cast('pointerdown',24);wheel(0);cast('pointerup',24);
  assert.ok(f.far.remotePressure.current);assert.equal(f.local.remotePressure.current,null);
});

test('a new pressure touch is required after keyboard or button zoom, but not at the 6m lens stop',t=>{
  const f=fixture(t,{coarse:true});assert.ok(f.open());const v=f.view;
  f.tap('KeyM');f.frame();resultBefore(f).node.click();f.tap('KeyR');f.frame();
  const btn=v.root.children.flatMap(n=>n.children).flatMap(n=>n.children).find(n=>n.dataset.survey==='zoom-in');
  assert(btn);const target=v.chosen;
  const keyZoom=()=>emit(v.closeButton,event('keydown',{key:'+',code:'Equal'}));
  pointer(f,v.power,'pointerdown',31);keyZoom();pointer(f,v.power,'pointerup',31);
  assert.equal(!!f.far.remotePressure.current,false);assert.equal(v.orbit.distance,15.84);
  pointer(f,v.power,'pointerdown',32);btn.click();pointer(f,v.power,'pointerup',32);
  assert.equal(!!f.far.remotePressure.current,false);assert.equal(v.chosen,target);
  while(v.orbit.distance>6)btn.click();
  pointer(f,v.power,'pointerdown',33);keyZoom();f.frame();pointer(f,v.power,'pointerup',33);
  assert.equal(v.orbit.distance,6);assert.equal('2/'+f.far.remotePressure.current?.id,target);
  assert.equal(f.local.remotePressure.current,null);
});

for(const [name,legs,changed] of [
  ['pan',[['KeyD']],true],['turn',[['ArrowRight']],true],['tilt',[['ArrowDown']],true],
  ['lift',[['KeyE']],true],['out and back',[['KeyD'],['KeyA']],true],
  ['neutral axes',[['KeyD','KeyA','ArrowRight','ArrowLeft','KeyE','KeyQ']],false],
  ['stationary',[[]],false],
]){
  test('held pressure during manual navigation: '+name,t=>{
    const f=fixture(t,{coarse:true});assert.ok(f.open());const v=f.view;
    f.tap('KeyM');f.frame();const far=resultBefore(f);far.node.click();f.tap('KeyR');f.frame();
    const start=physical(f),pose=()=>[v.orbit.focus.x,v.orbit.focus.z,v.orbit.yaw,v.orbit.pitch,v.orbit.elevation];
    const before=pose();pointer(f,v.power,'pointerdown',51);
    for(const [i,keys] of legs.entries()){
      for(const key of keys)f.key(key);f.frame(1/60);for(const key of keys)f.up(key);
      if(i===0)assert.equal(JSON.stringify(pose())!==JSON.stringify(before),changed);
    }
    pointer(f,v.power,'pointerup',51);
    assert.equal(!!f.far.remotePressure.current,!changed,'cancel only a physical press spanning real navigation');
    assert.equal(v.chosen,far.trace.id);
    if(changed){f.tap('KeyU');f.frame()}
    assert.equal('2/'+f.far.remotePressure.current?.id,far.trace.id);
    assert.equal(f.local.remotePressure.current,null);assert.equal(physical(f),start);assert.equal(f.writes(),0);
  });
}

test('tilt at its stop does not cancel pressure; a fresh U during movement still works',t=>{
  const f=fixture(t,{coarse:true});assert.ok(f.open());const v=f.view;
  f.tap('KeyM');f.frame();resultBefore(f).node.click();f.tap('KeyR');f.frame();
  f.key('ArrowUp');for(let i=0;i<100;i++)f.frame(1/60);f.up('ArrowUp');
  assert.equal(v.orbit.pitch,Math.PI/2-.006);
  const chosen=v.chosen;pointer(f,v.power,'pointerdown',60);
  f.key('ArrowUp');f.frame(1/60);f.up('ArrowUp');pointer(f,v.power,'pointerup',60);
  assert.equal('2/'+f.far.remotePressure.current?.id,chosen,'blocked pitch is not a reframe');
  f.tap('KeyK');f.frame();assert.equal(f.far.remotePressure.current,null);
  assert.ok(f.open());f.tap('KeyM');f.frame();resultBefore(f).node.click();f.tap('KeyR');f.frame();
  f.key('KeyD');f.frame(1/60);f.tap('KeyU');f.frame(1/60);f.up('KeyD');
  assert.equal('2/'+f.far.remotePressure.current?.id,v.chosen,'a newly pressed U remains usable while steering');
});
