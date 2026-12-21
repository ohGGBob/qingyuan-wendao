import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import {buildSync} from 'esbuild';

const req=createRequire(import.meta.url),m={exports:{}};
new Function('module','require',buildSync({
 stdin:{contents:[
  'export * as T from "three";',
  ...['HuanglongRules','HuanglongCast','HuanglongFlight','HuanglongTruceRules','HuanglongTruceText'].map(x=>'export * from "./src/story/'+x+'";'),
  'export * from "./src/world/HuanglongField";','export * from "./src/engine/CameraController";'
 ].join(''),resolveDir:process.cwd(),loader:'ts'},
 loader:{'.css':'empty'},bundle:true,platform:'node',format:'cjs',write:false,
}).outputFiles[0].text)(m,req);
const {T,SummitStory,SummitCast,createHuanglongField,CameraController,TruceProgress,blankTruce,
 secondDemand,truceText,marks}=m.exports;
const old=process.env.HUANGLONG_EXACT_C4==='1';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
const ordered=['fogGate:1','flight:0','challenge:0','challenge:1','challenge:2','wind:0','wind:1','cloud:0','cloud:1',
 'discern:0','discern:1','draw:0','draw:1','draw:2','draw:3','accept:0','accept:1','accept:2','net:0'];
const digest=[];
const rays=new T.Raycaster();
const sample=(camera,obstacles,actor)=>{
 const face=actor.head.localToWorld(v(0,.046,.065)), chest=actor.upper.localToWorld(v(0,.36,.09));
 const body=[];
 actor.root.traverse(x=>{if(x.isMesh&&!x.material.transparent)body.push(x)});
 const record=at=>{
  const gap=camera.position.distanceTo(at);
  rays.set(camera.position,at.clone().sub(camera.position).normalize());rays.near=.065;
  rays.far=gap-.018;
  const block=rays.intersectObjects(obstacles,false).find(x=>visible(x.object));
  rays.far=gap+.07;
  const hit=rays.intersectObjects(body,false).find(x=>visible(x.object));
  return {ndc:at.clone().project(camera).toArray(),terrain:block?.object.name??null,body:!!hit};
 };
 return {face:record(face),chest:record(chest),visible:visible(actor.root)};
};

function run(w,h,compact,reduced,dt){
 globalThis.innerWidth=w;globalThis.innerHeight=h;globalThis.matchMedia=()=>({matches:reduced});
 const scene=new T.Scene(),field=createHuanglongField(scene,compact,0,'gorge');
 const camera=new CameraController({colliders:field.colliders,ground:field.ground,terrain:field.terrain});
 const obs=[];
 field.root.traverse(x=>{if(x.isMesh&&[x.material].flat().some(m=>m.depthWrite&&!m.transparent))obs.push(x)});
 const cast=new SummitCast(field.root,field.marks.hall,field.terrain,reduced,compact);
 const q=new SummitStory(field.marks),p={position:field.spawn.clone(),velocity:v(),mode:'ground',yaw:0,
  health:100,maxHealth:100,qi:100,maxQi:100,stamina:100,maxStamina:100};
 camera.setAspect(w/h);
 // The last prelude leading into the dispute, not a synthetic accept
 // state. The production SevenFlights and all first-duel gates run.
 q.heard=q.second=true;q.rings=1;q.to('fogGate');
 field.setMist(1,0);
 const seq=[],counts={},poses=[],cuts=[],labels={};
 let early=false,attempted=0;
 try {
  for(let i=0;i<Math.ceil(78/dt);i++){
   const id=q.stage,pg=q.page,t=q.elapsed,key=id+':'+pg;
   const d=cast.sky?.duel,wind=d?.counter,aim=d?.silverAim,axis=[0,0];
   if(id==='wind'&&!pg&&d){
    if(wind.phase==='incoming')axis[0]=wind.side;
    if(wind.phase==='ready'){
     const a=aim.shown(q)?.target;
     if(a){
      const x=a.x-aim.cursor.x,y=a.y-aim.cursor.y,d=Math.hypot(x,y);
      if(d>5.2){axis[0]=.76*x/Math.max(9,d);axis[1]=-.76*y/Math.max(9,d)}
     }
    }
    wind.advance(dt,axis[0]);
    if(wind.phase==='ready')aim.advance(q,dt,axis);
   }
   if(id==='fogGate'&&pg&&t>.74)field.setMist(1,1);
   let action=false,pressed='';
   if(id==='fogGate'||id==='challenge'||id==='wind'&&pg||id==='discern'||id==='draw'||id==='accept'){
    if(id==='accept'&&!pg){
     const text=[];
     truceText(q,(speaker,speech,label)=>text.push(speaker,speech,label));
     labels[text[1]]=text[2];
     if(!old&&t>4.29&&t<secondDemand.ready){
      attempted++;
      early||=q.ready(p,field.mist);
     }
    }
    pressed='F';action=q.act(p,field.mist);
   }else if(id==='wind'&&d?.silverAim.ready(q,axis,false)){
    pressed='F';action=q.act(p,field.mist,'',axis);
   }else if(id==='cloud'&&!pg&&d?.pennantVisible(q)){
    pressed='F';action=q.flame(p,field.mist,true);
   }else if(id==='cloud'&&pg&&d){
    const mark=d.project(camera.camera);
    if(Number.isFinite(mark.x+mark.y)){pressed='J';action=q.eye(p,field.mist,true)}
   }
   if(action)assert.notEqual(key,q.stage+':'+q.page);
   const proof=cast.update(q,p.position,field.mist.opening), sampled=q.elapsed;
   const stage=q.stage,page=q.page;
   q.step(dt,p,proof,field.mist);
   if(cast.sky?.heroVisible){p.position.copy(cast.sky.heroPoint);p.velocity.set(0,0,0)}
   const view=cast.view(q,w/h,p.position);
   camera.update(dt,p,null,0,null,q.clock,false,null,view);
   field.update(p.position.x,p.position.z,q.clock,0);
   scene.updateMatrixWorld(true);
   if(q.stage==='wind')cast.sky?.duel?.sampleSilverScreen(q,camera.camera,w,h);
   if(q.stage==='cloud'&&!q.page)cast.sky?.duel?.samplePennants(q,camera.camera);
   const now=q.stage+':'+q.page;
   if(now!==key)seq.push({now,button:action?pressed:null,clock:+q.clock.toFixed(4),arrived:proof.sky?.arrived??null});
   if(stage==='accept'&&!page&&proof.duel&&proof.duel.stage==='accept'&&!proof.duel.page){
    for(const cue of ['aside','lowered','challenger','angered','heldBack'])if(proof.duel[cue]&&counts[cue]===undefined)counts[cue]=sampled;
    if(!old&&q.page===0&&sampled>=secondDemand.reaction+.10&&
      (sampled%0.2<dt||Math.abs(sampled-5.22)<dt)){
     const lu=cast.actors[0],gu=cast.actors[6],shot=view?.shot;
     const receivers=shot?.endsWith('-both-hold')?[lu,gu]:shot?.endsWith('-held-duty')?[lu]:[gu];
     assert.ok(shot?.endsWith('-both-hold')||shot?.endsWith('-held-duty')||shot?.endsWith('-held-guest'));
     cuts.push({t:sampled,shot,viewMoved:camera.camera.position.distanceTo(view.eye),samples:receivers.map(x=>sample(camera.camera,obs,x))});
     assert.ok(lu.root.position.distanceToSquared(marks[1])<.008&&gu.root.position.distanceToSquared(marks[3])<.008);
    }
   }else if(stage==='accept'&&page===1&&sampled>.27&&sampled<1.86){
    const lu=cast.actors[0],gu=cast.actors[6];
    poses.push({t:sampled,pitch:lu.upper.rotation.x,arm:lu.arms[0].shoulder.rotation.x,
      facing:lu.root.rotation.y,guFacing:gu.root.rotation.y});
   }
   if(q.stage==='net'){
    assert.ok(cast.sky?.battle&&cast.sky.heroVisible);
    assert.equal(q.chargeReady(p,field.mist),false,'no spell pre-spent entering the next match');
    assert.equal(q.charge(p,field.mist),false);
    assert.deepEqual({health:p.health,qi:p.qi,mode:p.mode},{health:100,qi:100,mode:'ground'});
    break;
   }
  }
  return {w,h,reduced,seq,counts,poses,cuts,early,attempted,labels,end:q.stage+':'+q.page};
 }finally{field.dispose();scene.clear()}
}

for(const [w,h,compact,reduced,dt] of [
 [720,450,true,false,1/30],[390,810,true,false,1/30],[320,568,true,true,1/13],
 [1280,720,false,false,1/60],[740,360,false,false,1/45],[360,800,true,true,1/60],
])test(w+'×'+h+' from sealed mist through Second Duel entrance (reduced '+reduced+')',()=>{
 const r=run(w,h,compact,reduced,dt);
 digest.push(r);
 assert.equal(r.end,'net:0',JSON.stringify(r.seq));
 assert.deepEqual(r.seq.map(x=>x.now),ordered);
 assert.deepEqual(r.seq.slice(-4).map(x=>[x.button,x.arrived]),[['F',127],['F',127],['F',127],['F',127]]);
 assert.deepEqual(r.seq.filter(x=>x.button==='J').map(x=>x.now),['discern:0']);
 if(old){
  assert.equal(r.counts.angered,undefined);assert.equal(r.counts.heldBack,undefined);
  assert.equal(Object.keys(r.labels).some(s=>s.includes('两名元婴')),false);
  return;
 }
 assert.ok(r.attempted>26&&r.early===false,'F cannot skip the real challenge reaction');
 assert.ok(r.counts.aside<r.counts.lowered&&r.counts.lowered<r.counts.challenger&&r.counts.challenger<r.counts.angered&&r.counts.angered<r.counts.heldBack,
  JSON.stringify(r.counts));
 assert.ok(Object.keys(r.labels).some(s=>s.includes('两名元婴')));
 assert.ok(Object.values(r.labels).every(x=>x==='主动请战 · F'));
 const l=r.poses.find(x=>Math.abs(x.t-.37)<dt),follow=r.poses.find(x=>Math.abs(x.t-1.72)<dt);
 assert.ok(l.pitch<-.035&&follow.arm<-.28,'Lu recoils first, lowers a hand to reassure after recovering '+JSON.stringify({l,follow}));
 assert.ok(Math.abs(l.facing-l.guFacing)>.15);
 const shots=new Set(r.cuts.map(x=>x.shot));
 assert.deepEqual([...shots].sort(),w/h<.9?['huanglong-truce-held-duty','huanglong-truce-held-guest']:['huanglong-truce-both-hold']);
 for(const cut of r.cuts){
  assert.ok(cut.viewMoved<.04,'authored eye cannot start inside geometry');
  for(const s of cut.samples){
   assert.ok(s.visible&&s.face.body&&s.chest.body&&s.face.terrain===null&&s.chest.terrain===null,
    'camera sees actually articulated cast, not terrain '+JSON.stringify({w,h,cut}));
   for(const part of [s.face,s.chest])assert.ok(Math.abs(part.ndc[0])<.94&&part.ndc[1]>-.51&&part.ndc[1]<.89&&Math.abs(part.ndc[2])<1,
    'frame leaves space for the HUD and does not crop the face '+JSON.stringify({w,h,cut}));
  }
 }
 assert.ok(r.cuts.length>7);
});

if(!old)test('stale or skipped reaction does not unlock F; first fight gates and existing page count preserved',()=>{
 const gate=new TruceProgress();
 const page=(p,e)=>({stage:'accept',page:p,elapsed:e});
 const draw=(p,e)=>({stage:'draw',page:p,elapsed:e});
 const event=(key,q)=>gate.read(q,{...blankTruce(),[key]:true});
 for(const [pg,keys,edge] of [[0,['torn','stowed','standing','litAgain'],3.73],[1,['halt'],1.85],
  [2,['glanced','assent'],1.88],[3,['maBack','vanishing','withdrawn','kuBack'],4.68]]){
  assert.equal(gate.ready(draw(pg,99)),false);
  keys.forEach(k=>event(k,draw(pg,1)));
  assert.equal(gate.ready(draw(pg,edge)),false);
  assert.equal(gate.ready(draw(pg,edge+.01)),true);
 }
 for(const cue of ['aside','lowered','challenger'])event(cue,page(0,3.02));
 event('heldBack',page(0,9));event('angered',page(1,9));
 assert.equal(gate.ready(page(0,99)),false);
 event('angered',page(0,5.24));
 assert.equal(gate.ready(page(0,99)),false);
 event('heldBack',page(0,6.45));
 assert.equal(gate.ready(page(0,secondDemand.ready)),false);
 assert.equal(gate.ready(page(0,secondDemand.ready+.01)),true);
 event('asked',page(1,1));event('cautioned',page(1,2));
 assert.equal(gate.ready(page(1,2.12)),true);
 for(const cue of ['coiled','ascending','facing'])event(cue,page(2,2.98));
 assert.equal(gate.finished(page(2,2.98)),false);
 assert.equal(gate.finished(page(2,2.99)),true);
});

test.after(()=>{
 if(process.env.HUANGLONG_TRUCE_RECEIPT)writeFileSync(process.env.HUANGLONG_TRUCE_RECEIPT,
  JSON.stringify({old,candidateSourceMarker:readFileSync('src/story/HuanglongTruceRules.ts','utf8').includes('heldBack'),runs:digest},null,2)+'\n');
});
