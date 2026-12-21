import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url),mod={exports:{}};
const source=buildSync({stdin:{contents:[
 'export * as T from "three";','export * from "./src/story/HuanglongRules";','export * from "./src/story/HuanglongScholarReturn";',
 'export * from "./src/story/HuanglongLotusAim";','export * from "./src/story/HuanglongPursuitRules";',
 'export * from "./src/story/HuanglongPursuitPath";','export * from "./src/story/HuanglongPursuitArt";',
 'export * from "./src/story/HuanglongLampClashView";','export * from "./src/story/HuanglongLampClashRules";',
 'export * from "./src/story/HuanglongLotusRules";'].join(''),resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'cjs',platform:'node',write:false});
new Function('module','require',source.outputFiles[0].text)(mod,req);
const {T,ScholarHandoff,scholarView,scholarLayout,scholarMotion,site,distantHan,HuanglongLotusAim,Glyphs,PursuitControl,clashPages,clashInput,lotusDirectStage}=mod.exports;
const q=(s,t,o=0)=>({stage:s,page:0,elapsed:t,clock:o+t});
function newRig(aspect,side,reduced){
 const group=new T.Group(),art=new ScholarHandoff(group,reduced,aspect<1),basket=new T.Group(),fx=new Glyphs(group);
 group.add(basket);const frame=new HuanglongLotusAim().frame,ctrl=new PursuitControl();
 const w=site.arrival.clone(),start=distantHan(site.bank,w,side),l=scholarLayout(q('lotusScholarTrace',0),start,w);
 const recv=w.clone().add(new T.Vector3(.185,1.165,.27).applyAxisAngle(new T.Vector3(0,1,0),Math.atan2(l.feet.x-w.x,l.feet.z-w.z)));
 return {r:group,art,basket,fx,frame,ctrl,recv,l,run(stage,t,opts={}){
  const c=q(stage,t,stage==='lotusScholarReturn'?9:0),shot=scholarView(c,aspect,start,w),cam=new T.PerspectiveCamera(shot.fov,aspect,.045,400);
  cam.position.copy(shot.eye);cam.lookAt(opts.away?shot.eye.clone().multiplyScalar(2).sub(shot.focus):shot.focus);cam.updateMatrixWorld(true);
  ctrl.begin(c,frame);ctrl.advance(c,1/30,opts.axes??[0,0],frame);
  const m=scholarMotion(c,l,recv),seen=[];
  fx.begin();const show=art.draw(c,l,recv,opts.wrong?m.lamp.clone().addScalar(.20):m.lamp,basket,cam,frame,opts.x??ctrl.x,fx,(a,b)=>{if(b)seen.push(a)});fx.end();
  ctrl.observe(c,show);return {c,seen,show,m,cam};
 }};
}
test('only the new trace accepts D, release and G; return has no new inventory cast or direct skip',()=>{
 const order=clashPages.slice(-3).map(x=>[x.stage,[...x.marks]]);
 assert.deepEqual(order,[['lotusMoonEdge',['han-catches-moon','silver-misses','moon-at-edge']],['lotusScholarTrace',['hands-rejoin','scholar-appears']],['lotusScholarReturn',['wicker-departs','lamp-arrives']]]);
 assert.deepEqual(clashInput('lotusScholarTrace'),{axis:'D',key:'KeyG'});assert.equal(clashInput('lotusScholarReturn'),undefined);
 assert.equal(lotusDirectStage('lotusScholarTrace'),false);
});
for(const [aspect,side,reduced] of [[390/810,1,true],[16/9,1,false],[320/740,-1,true],[4/3,-1,false]]){
 test('actual Three meshes: both props and truthful screen receipts, aspect='+aspect+' flank='+side,()=>{
  const rig=newRig(aspect,side,reduced),trace=new Set(),handoff=new Set(),wrong=new Set(),away=new Set();let accepted=false;
  for(let i=0;i<=84;i++){
   const t=i/30,out=rig.run('lotusScholarTrace',t,{axes:i<20?[-1,0]:i<58?[1,0]:[0,0]});
   for(const s of out.seen)trace.add(s);
   if(i<40)assert.equal(rig.ctrl.canCast(out.c,[0,0]),false,'wrong/still cannot cast');
   if(rig.ctrl.canCast(out.c,[0,0]))accepted=true;
  }
  assert.deepEqual([...trace],['hands-rejoin','scholar-appears']);
  // An ordinary player obeys the first "release" prompt rather than pinning
  // the stick against the gate. Its entire alignment band must be genuinely on the rim.
  for(const x of [1.6001,1.62,1.69,1.77,1.84,1.90]){
   const p=rig.run('lotusScholarTrace',3,{x});
   assert.equal(p.show,true,'early release on the physical ring at '+x);
   assert.ok(rig.frame.target.distanceTo(rig.frame.marker)<.044);
   assert.equal(rig.run('lotusScholarTrace',3.03,{x,wrong:true}).show,false,'wrong bronze cannot light G');
  }
  const player=newRig(aspect,side,reduced);let released=false,ready=false;
  for(let i=1;i<140;i++){
   const t=i/37;
   const z=player.run('lotusScholarTrace',t,{axes:t>1.5&&!released?[1,0]:[0,0]});
   if(!released&&player.frame.phase==='settle')released=true;
   if(released&&player.ctrl.canCast(z.c,[0,0])){ready=true;break;}
  }
  assert.ok(released&&ready,'obey first release UI, then cast without further input');
  assert.equal(accepted,true,'manual release and alignment');
  const portrait=rig.run('lotusScholarTrace',2.6,{x:1.9}),eye=rig.l.face.clone().project(portrait.cam),hip=rig.l.local(0,.67,0).project(portrait.cam);
  assert.ok((eye.y-hip.y)/2>.32,'after the silver hands meet, face-to-hip must fill at least a third of frame height');
  assert.ok(portrait.cam.fov<43,'do not keep framing the distant vanished hands');

  let prev=rig.run('lotusScholarReturn',0);assert.ok(prev.m.basket.distanceTo(rig.l.hold)<1e-7,'continuous handle');
  for(let i=1;i<=75;i++){
   const out=rig.run('lotusScholarReturn',i/30);for(const s of out.seen)handoff.add(s);
   for(const s of rig.run('lotusScholarReturn',i/30,{wrong:true}).seen)wrong.add(s);
   for(const s of rig.run('lotusScholarReturn',i/30,{away:true}).seen)away.add(s);
   assert.ok(out.m.lamp.distanceTo(out.m.basket)<.093,'same bronze stays inside throughout');
   assert.ok(out.m.basket.distanceTo(prev.m.basket)<.42,'no cut or teleport on throw');
   prev=out;
  }
  assert.deepEqual([...handoff],['wicker-departs','lamp-arrives']);
  assert.equal(wrong.size,0);assert.equal(away.size,0);
  assert.ok(rig.basket.position.distanceTo(rig.recv)<.03);
  assert.ok(rig.art.net.visible&&rig.art.net.position.distanceTo(rig.recv)>.48);
  rig.art.hide();assert.equal(rig.art.root.visible,false);
 });
}


// Explicit in-memory tail fixture. This proves the production parent action dispatch
// (which owns F) as well as the child page order. It does not claim a run from the opening.
test('the old ending F dispatches through SummitStory, G resolves the next page, and only the receipt ends the rehearsal',()=>{
 const {SummitStory,pursuitPages,noLotus}=mod.exports,Z=()=>new T.Vector3();
 const parent=new SummitStory({hall:Z(),gate:Z(),outer:Z()},true),feet={position:Z(),velocity:Z(),mode:'ground',health:100},mist={opening:1,density:1};
 const idx=pursuitPages.findIndex(p=>p.stage==='lotusMoonEdge');
 parent.lotus.page=8+idx;parent.stage='lotusMoonEdge';parent.elapsed=4; parent.clock=40;
 function see(seen,onMark=false){
   parent.elapsed+=.02;parent.clock+=.02;
   parent.lotus.read(parent,{...noLotus(),stage:parent.stage,page:0,fieldBound:true,clock:parent.clock,elapsed:parent.elapsed,aimed:onMark,pursuit:{seen,onMark}});
 }
 const edge=clashPages.at(-3),trace=clashPages.at(-2),returned=clashPages.at(-1);
 assert.equal(parent.act(feet,mist),false);
 for(const cue of edge.marks)see([cue]);
 assert.equal(parent.finished,false);assert.equal(parent.ready(feet,mist),true);
 assert.equal(parent.act(feet,mist),true);assert.equal(parent.stage,trace.stage);
 parent.elapsed=3;
 assert.equal(parent.act(feet,mist),false);assert.equal(parent.lotusDirect(feet),false);
 for(const cue of trace.marks)see([cue]);
 assert.equal(parent.lotusCast(feet,'KeyG'),false);
 see([],true);assert.equal(parent.lotusCast(feet,'KeyX'),false);
 assert.equal(parent.lotusCast(feet,'KeyG'),true);assert.equal(parent.stage,returned.stage);
 parent.elapsed=3;see(['wicker-departs']);assert.equal(parent.finished,false);
 see(['lamp-arrives']);assert.equal(parent.finished,true);
});

