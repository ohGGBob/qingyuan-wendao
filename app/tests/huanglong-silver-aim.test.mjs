import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const mod={exports:{}},req=createRequire(import.meta.url);
const bundle=buildSync({stdin:{contents:[
 'export * as T from "three";',
 'export * from "./src/story/HuanglongDuel";',
 'export * from "./src/story/HuanglongDuelRules";',
 'export * from "./src/story/HuanglongRules";',
 'export * from "./src/story/HuanglongCross";',
 'export * from "./src/story/NascentWitnesses";',
 'export * from "./src/engine/InputManager";'
 ].join(''),resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false});
new Function('module','require',bundle.outputFiles[0].text)(mod,req);
const {T,HuanglongDuel,SummitStory,HuanglongCross,InputManager,makeSupportingRole}=mod.exports;
const neutral=[0,0],num=(x,v)=>Math.abs(x)<=v;
const vec=()=>new T.Vector3();
function game(width,height,reduced){
 const root=new T.Group(),mat=new T.MeshStandardMaterial({vertexColors:true});
 const actor=name=>{
  const r=makeSupportingRole(name,{coat:0x71351f,cloth:0x633129,trim:0xa8612c,hair:0x231c16,skin:0xbb7a51},mat,false,false,16);
  root.add(r.root);return r;
 };
 const ku=actor('缠蟒法士'),ma=actor('马姓老者'),stand=actor('余将');
 const cast={caster:ku,elder:ma,shadow:stand,tall:stand,lu:stand,gu:stand,hero:vec(),light:()=>true};
 const duel=new HuanglongDuel(root,reduced,width<height,cast);
 const q=new SummitStory({hall:vec(),gate:vec(),outer:vec()});
 // Prior natural scenes aren't the subject of this test. Begin at the existing
 // wind page with its preceding visit flags. Do not set wind or cross receipts.
 q.stage='wind';q.page=0;q.elapsed=0;q.clock=35;
 q.heard=q.challenged=q.second=true;q.rings=1;
 const p={position:vec(),velocity:vec(),mode:'ground',health:100};
 const mist={opening:1,density:1};
 const aspect=width/height;
 const aim=duel.silverAim;
 const step=(axis=neutral,h=1/60,{draw=true,hide=false}={})=>{
  if(q.stage==='wind'&&!q.page){
   duel.counter.advance(h,axis[0]);
   if(duel.counter.phase==='ready')aim.advance(q,h,axis);
  }
  duel.update(q,ma,ku);
  q.step(h,p,{caught:false,struck:false,sealed:false,duel:duel.proof},mist);
  const shot=duel.view(q,aspect,p.position),cam=new T.PerspectiveCamera(shot.fov,aspect,.05,300);
  cam.position.copy(shot.eye);cam.lookAt(hide?shot.eye.clone().multiplyScalar(2).sub(shot.focus):shot.focus);
  if(draw){duel.sampleSilverScreen(q,cam,width,height);if(q.stage==='cloud'&&!q.page)duel.samplePennants(q,cam)}
  return {cam,shot};
 };
 const fire=(axes=neutral,held=false)=>q.page===0&&aim.ready(q,axes,held)&&q.act(p,mist,'',axes);
 const oldF=()=>q.act(p,mist);
 function catchBoth(){
  for(let i=0;i<1400&&duel.counter.phase!=='ready';i++){
   const c=duel.counter,axis=c.phase==='incoming'?[c.side,0]:neutral;
   step(axis);
  }
  assert.equal(duel.counter.count,2,'hit both real wind fronts');assert.equal(duel.counter.phase,'ready');
 }
 function steer(which,rate=1,dt=1/60){
  let max=1600;
  for(;max>0;max--){
   const view=aim.shown(q);
   assert.ok(view,'projection of the physical scroll, Ku and drake');
   const target=view[which],x=target.x-aim.cursor.x,y=target.y-aim.cursor.y;
   if(Math.hypot(x,y)<5)break;
   const v=Math.max(1,Math.hypot(x,y)/8);
   step([num(x,1)?0:rate*x/(v*8),num(y,1)?0:-rate*y/(v*8)],dt);
  }
  assert.ok(max>0,'a player at supported sensitivity can reach '+which);
  for(let i=0;i<21;i++)step(neutral,dt);
 }
 return {q,p,duel,aim,root,ku,ma,mist,step,fire,oldF,catchBoth,steer};
}
test('wind receipts: early F, idle F, and either single or wrong wind front cannot launch',()=>{
 const rig=game(1280,720,false);
 for(let i=0;i<470;i++){
  rig.step(i>180?[-1,0]:neutral);
  assert.equal(rig.oldF(),false);
 }
 assert.equal(rig.duel.counter.count,1,'remaining F never bypasses the neglected right flame');
 assert.equal(rig.fire(),false);
 rig.catchBoth();
 for(let i=0;i<50;i++)rig.step();
 assert.equal(rig.aim.state(rig.q),'aim','waiting is not aiming');
 assert.equal(rig.oldF(),false);assert.equal(rig.fire(),false);
});
for(const [w,h,reduced,sensitivity,dt] of [
 [1280,720,false,1,1/60],[960,594,false,1,1/60],[390,810,false,.64,1/60],
 [320,568,true,.56,1/37],[360,740,true,.78,1/30],[740,360,false,.7,1/37],
]){
 test('live-pose projection, wrong creature, release and blur: '+[w,h,reduced].join('/'),()=>{
  const rig=game(w,h,reduced);
  rig.catchBoth();
  rig.steer('dragon',sensitivity,dt);
  const wrong=rig.aim.shown(rig.q).dragon;
  assert.ok(Math.hypot(wrong.x-rig.aim.cursor.x,wrong.y-rig.aim.cursor.y)<8,'actually aiming at the wrong creature');
  assert.equal(rig.fire(),false);assert.equal(rig.oldF(),false);
  rig.steer('target',sensitivity,dt);
  assert.equal(rig.aim.state(rig.q),'ready');
  assert.equal(rig.fire([.26,0]),false,'movement carried into the confirm frame');
  assert.equal(rig.fire(neutral,true),false,'held opposite keys are not release');
  rig.aim.disturb();
  assert.equal(rig.fire(),false,'between-frame motion revokes the old confirm');
  rig.aim.invalidate();
  assert.equal(rig.fire(),false,'blur/resize revokes the last presented pose');
  for(let i=0;i<20;i++)rig.step();
  assert.equal(rig.fire(),false,'waiting after recovery does not bank intent');
  rig.steer('target',sensitivity,dt);
  assert.equal(rig.fire(),true);assert.equal(rig.q.page,1);
  assert.equal(rig.fire(),false,'no duplicate cast');
  assert.equal(rig.oldF(),false,'no skip into the banners on the same frame');
 });
}
test('the actual InputManager touch stick can aim and release, but a second thumb while it moves is denied',()=>{
 const saved={window:globalThis.window,document:globalThis.document,innerWidth:globalThis.innerWidth};
 const canvas=new EventTarget();canvas.setPointerCapture=()=>{};
 const win=new EventTarget(),doc=new EventTarget();doc.body={classList:{contains:()=>false}};
 Object.assign(globalThis,{window:win,document:doc,innerWidth:390});
 const signal=(target,type,info)=>{const e=new Event(type,{cancelable:true});Object.assign(e,info);target.dispatchEvent(e)};
 try{
  const input=new InputManager(canvas,()=>{}),rig=game(390,810,false);
  rig.catchBoth();
  const id=7,x=59,y=510,point=(offsetX,offsetY)=>({pointerType:'touch',pointerId:id,clientX:x+offsetX,clientY:y+offsetY});
  signal(canvas,'pointerdown',point(0,0));
  assert.equal(input.axes()[0],0);
  for(let i=0;i<600;i++){
   const p=rig.aim.shown(rig.q).target,dx=p.x-rig.aim.cursor.x,dy=p.y-rig.aim.cursor.y;
   if(Math.hypot(dx,dy)<7)break;
   const norm=Math.max(Math.hypot(dx,dy),9);
   signal(win,'pointermove',point(51*dx/norm,51*dy/norm));
   rig.step(input.axes());
  }
  assert.ok(rig.aim.shown(rig.q));
  assert.notEqual(Math.hypot(...input.axes()),0);
  assert.equal(rig.fire(input.axes()),false,'target within range but thumb not released');
  signal(win,'pointerup',point(0,0));
  assert.deepEqual(input.axes(),[0,0]);
  assert.equal(rig.fire(input.axes()),false,'release alone is not enough for the hold window');
  for(let i=0;i<16;i++)rig.step(input.axes());
  assert.equal(rig.fire(input.axes()),true,'released actual left stick and stable projected target');
  assert.equal(rig.fire(input.axes()),false);
 }finally{Object.assign(globalThis,saved)}
});
test('contact: advancing the clock alone, a turned camera, and hidden draw geometry never produce the cross proof',()=>{
 const rig=game(390,810,true);rig.catchBoth();rig.steer('target',.68);
 assert.equal(rig.fire(),true);
 for(let i=0;i<190;i++)rig.step(neutral,1/60,{draw:false});
 assert.ok(rig.q.elapsed>3);
 assert.equal(rig.oldF(),false);
 for(let i=0;i<10;i++)rig.step(neutral,1/60,{hide:true});
 assert.equal(rig.oldF(),false,'red/silver touching off-screen cannot reach the next state');
 const mesh=rig.root.getObjectByName('银虹 · 赤芒相缠');
 assert.ok(mesh?.visible);assert.ok(mesh.geometry.drawRange.count>100);
 const crossRoot=mesh.parent;crossRoot.visible=false;
 rig.step();assert.equal(rig.oldF(),false,'hidden draw tree cannot set a receipt');
 crossRoot.visible=true;
 for(let i=0;i<3;i++)rig.step();
 assert.equal(rig.q.page,1);
 assert.equal(rig.duel.proof.engaged,true,'paired geometry plus the presented actual view, not a timer');
 assert.equal(rig.oldF(),true);assert.equal(rig.q.stage,'cloud');
});
test('a lone silver stripe does not stand in for the red knife; drawing both and observing contact does',()=>{
 const s=new T.Group(),cross=new HuanglongCross(s,false);
 const camera=new T.PerspectiveCamera(52,1.4,.1,200);
 camera.position.set(0,51,-12);camera.lookAt(0,49,-30);
 cross.update(.49);cross.observeCross(camera);
 assert.equal(cross.engaged,false);
 cross.update(9);assert.equal(cross.engaged,false);
 cross.observeCross(camera);assert.equal(cross.engaged,true);
 cross.update(-1);assert.equal(cross.engaged,false);
});
test('stock entry stays in the old Mountain flow: launch/post-draw order, touch release and save boundary',()=>{
 const trial=readFileSync('src/story/HuanglongTrial.ts','utf8');
 const controls=readFileSync('src/story/HuanglongRules.ts','utf8');
 const styles=readFileSync('src/story/huanglong.css','utf8');
 assert.match(trial,/graphics\.render\(dt,q\.clock,p\.position,0\);[\s\S]*?sky\.duel\.sampleSilverScreen/);
 assert.match(trial,/if\(silverPage\(q\)&&liveSilver\(\)\?\.ready\(q,axes,silverHeld\(\)\)!==true\)return/);
 assert.match(trial,/clearSilver\(\);input\.clear\(\);gestures\.clear\(\)/);
 assert.doesNotMatch(trial,/\b(?:sessionStorage|localStorage|indexedDB)\b/);
 assert.match(controls,/case 'wind':\s*if\(!this\.page\)\{this\.page\+\+;this\.elapsed=0\}else this\.to\('cloud'\)/);
 assert.match(controls,/case 'accept':\s*if\(this\.page<2\)\{this\.page\+\+;this\.elapsed=0\}\s*else\{this\.bolt\.begin\(\);this\.to\('net'\)\}/);
 assert.match(styles,/\.qy-summit button,body\.qy-on-summit \.qy-lab-trigger\{[\s\S]*?min-height:44px/);
});

function enterBanners(rig,dt){
 rig.catchBoth();rig.steer('target',.8,dt);
 assert.equal(rig.fire(),true,'actual first silver strike on Ku');
 for(let i=0;i<Math.ceil(3.0/dt);i++)rig.step(neutral,dt);
 assert.equal(rig.oldF(),true,'actual silver and red contact presented');
 assert.deepEqual([rig.q.stage,rig.q.page],['cloud',0]);
}
for(const [w,h,rm,dt] of [[1280,720,false,1/60],[390,810,true,1/30],[320,568,true,1/13],[740,360,false,1/45]]){
 test('Ku raises two standards → visible flame junction → command red breath; Han opens eyes only after concealment: '+[w,h,rm,dt].join('/'),()=>{
  const r=game(w,h,rm),{q,p,mist,duel}=r;
  enterBanners(r,dt);
  const flame=()=>q.flame(p,mist,duel.pennantVisible(q));
  assert.equal(flame(),false,'no skipped initial form');
  assert.equal(q.eye(p,mist,true),false,'Han cannot order the drake');
  const core=r.root.getObjectByName('精气'),tail=r.root.getObjectByName('窟耀 · 赤息尾芒');
  for(let i=0;i<Math.ceil(5/dt);i++){
   r.step(neutral,dt,{draw:false});
   assert.equal(core.visible,false,'no signal without player command');
   assert.equal(tail.visible,false);
   assert.equal(duel.proof.breath,false);assert.equal(duel.proof.covered,false);
  }
  assert.equal(flame(),false,'time and two unseen columns do not give the command');
  r.step(neutral,dt,{hide:true});
  assert.equal(flame(),false,'offscreen junction');
  const {cam}=r.step(neutral,dt);
  const left=duel.banners.branches[0],right=duel.banners.branches[1];
  assert.equal(duel.pennantVisible(q),true,'actual fork tips and both banners fit the game camera');
  assert.equal(q.flame({...p,health:0},mist,true),false);
  assert.equal(q.flame(p,{opening:0,density:0},true),false);
  left.column.visible=false;duel.samplePennants(q,cam);
  assert.equal(flame(),false,'only one physical column');
  left.column.visible=true;right.column.position.x+=1;
  duel.samplePennants(q,cam);assert.equal(flame(),false,'ends no longer meet');
  r.step(neutral,dt);right.root.visible=false;duel.samplePennants(q,cam);
  assert.equal(flame(),false,'second standard hidden');
  right.root.visible=true;left.root.children[1].visible=false;duel.samplePennants(q,cam);
  assert.equal(flame(),false,'a bare staff is not a second standard');left.root.children[1].visible=true;
  r.step(neutral,dt);duel.invalidatePennants();assert.equal(flame(),false,'pause/resize rewinds presentation receipt');
  r.step(neutral,dt);for(let i=0;i<Math.ceil(.13/dt);i++)r.step(neutral,dt,{draw:false});
  assert.equal(flame(),false,'a stale frame is not a fresh confirmation');
  r.step(neutral,dt);assert.equal(q.act(p,mist,'K'),false);assert.equal(r.oldF(),false);
  assert.equal(q.eye(p,mist,true),false);
  assert.equal(flame(),true);assert.deepEqual([q.stage,q.page],['cloud',1]);
  assert.equal(flame(),false,'repeat F cannot emit a second breath');
  assert.equal(q.eye(p,mist,true),false,'no J while the drake has not entered');
  let samples=0,start=false,arrival=false,trail=false,sawCover=false,lastDist=Infinity,camLast;
  for(let i=0;i<Math.ceil(3.3/dt);i++){
   camLast=r.step(neutral,dt).cam;
   if(core.visible){
    const source=r.ku.head.localToWorld(vec().set(0,-.045,.112)),dragon=duel.mouth;
    if(core.position.distanceTo(source)<.42)start=true;
    const d=core.position.distanceTo(dragon);if(duel.proof.breath&&d<.59)arrival=true;
    if(samples>0)assert.ok(d<lastDist+.09,'red energy approaches the living drake');
    lastDist=d;samples++;
    if(tail.visible){
     assert.ok(tail.scale.y>.025&&tail.material.opacity>0);trail=true;
     const head=tail.localToWorld(vec().set(0,.5,0));assert.ok(head.distanceTo(core.position)<.01);
    }
   }
   sawCover ||= duel.proof.covered;
   if(!sawCover)assert.equal(q.eye(p,mist,true),false,'cannot eye an unobscured drake');
  }
  assert.ok(samples>=5&&start&&arrival&&trail&&sawCover,'witness mouth origin, real drake contact and concealment');
  assert.equal(core.visible,false);assert.equal(tail.visible,false);
  assert.equal(q.eye(p,mist,false),false,'offscreen cloud is not visible to Han');
  const pos=duel.project(camLast);
  assert.ok(Number.isFinite(pos.x+pos.y));
  assert.equal(q.eye(p,mist,true),true);assert.deepEqual([q.stage,q.page],['discern',0]);
  assert.equal(r.oldF(),false,'cannot skip the revealed drake');
  for(let i=0;i<Math.ceil(6/dt);i++)r.step(neutral,dt);
  assert.equal(r.oldF(),true,'existing scroll technique still follows');
  assert.deepEqual([q.stage,q.page],['discern',1]);
 });
}
test('keyboard and existing touch action share the new one-shot and never write a save',()=>{
 const trial=readFileSync('src/story/HuanglongTrial.ts','utf8');
 assert.ok(trial.includes("if(keys.includes('KeyF')){if(q.stage==='cloud'&&q.page===0)commandFlame()"));
 assert.ok(trial.includes("q.stage==='cloud'&&!paused?(q.page===0?commandFlame():observe())"));
 assert.match(trial,/graphics\.render\(dt,q\.clock,p\.position,0\);[\s\S]*?samplePennants\(q,camera\.camera\)/);
 assert.doesNotMatch(trial,/\b(?:sessionStorage|localStorage|indexedDB)\b/);
});
