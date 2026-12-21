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
 'export * from "./src/story/NascentWitnesses";',
 'export * from "./src/story/HuanglongSealCanopy";',
 'export * from "./src/story/HuanglongSealFlow";'
 ].join(''),resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false});
new Function('module','require',bundle.outputFiles[0].text)(mod,req);
const {T,HuanglongDuel,SummitStory,makeSupportingRole,canopyGlimmer,canopyShown,canopyImpact,firstRush,reverseRush,finalRush}=mod.exports;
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
  if(q.stage==='discern'&&q.page===1)duel.sealAxis=axis[0];
  duel.update(q,ma,ku);
  q.step(h,p,{caught:false,struck:false,sealed:false,duel:duel.proof},mist);
  const shot=duel.view(q,aspect,p.position),cam=new T.PerspectiveCamera(shot.fov,aspect,.05,300);
  cam.position.copy(shot.eye);cam.lookAt(hide?shot.eye.clone().multiplyScalar(2).sub(shot.focus):shot.focus);
  if(draw){duel.sampleSilverScreen(q,cam,width,height);if(q.stage==='cloud'&&!q.page)duel.samplePennants(q,cam)}
  return {cam,shot,at:q.elapsed-h,before:q.stage+':'+q.page};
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
function enterBanners(rig,dt){
 rig.catchBoth();rig.steer('target',.8,dt);
 assert.equal(rig.fire(),true,'actual first silver strike on Ku');
 for(let i=0;i<Math.ceil(3.0/dt);i++)rig.step(neutral,dt);
 assert.equal(rig.oldF(),true,'actual silver and red contact presented');
 assert.deepEqual([rig.q.stage,rig.q.page],['cloud',0]);
}

function beginScroll(r,dt){
 const {q,p,mist,duel}=r;
 enterBanners(r,dt);
 for(let i=0;i<Math.ceil(1.45/dt);i++)r.step(neutral,dt);
 assert.equal(q.flame(p,mist,duel.pennantVisible(q)),true);
 let last;
 for(let i=0;i<Math.ceil(3.42/dt);i++)last=r.step(neutral,dt);
 const point=duel.project(last.cam);
 assert.equal(q.eye(p,mist,Number.isFinite(point.x+point.y)),true);
 for(let i=0;i<Math.ceil(5.70/dt);i++)r.step(neutral,dt);
 assert.equal(q.stage,'discern');assert.equal(q.page,0);
 assert.equal(r.oldF(),true);assert.equal(q.page,1);
}

function fits(camera,at,rectangle=.96){
 const p=at.clone().project(camera);
 return Math.abs(p.x)<rectangle&&Math.abs(p.y)<rectangle&&Math.abs(p.z)<1;
}
for(const [w,h,reduced,dt] of [
 [1280,720,false,1/60],[390,810,false,1/30],[320,568,true,1/13],
 [740,360,false,1/45],[360,800,true,1/60]
]){
 test('real scroll release, five wisps, visible roof, first red strike, brief stop and old duel: '+[w,h,reduced,dt].join('/'),ctx=>{
  const r=game(w,h,reduced),{q,p,mist,duel}=r;
  beginScroll(r,dt);
  const {canopy,flow}=duel.seal;
  const initial=p.position.clone();
  let glimmerFrame=-1,firstPlate=-1,flashFrame=-1,beforeDrop=-Infinity,roofFrames=0,contacts=0,gap=0;
  let didOpen=false,didTear=false,didClear=false,deckAtClosure=NaN,beamFits=0;
  let heldRounds=0,didAppear=false,seenStrike=false,baselineHealth=p.health;
  const oracle=[];
  for(let i=0;i<Math.ceil(9.2/dt);i++){
   const t=q.elapsed;
   // Existing bilateral ward optionally buys time; the new drop does not
   // consume either ward counter, add a key, or replace the old outcome.
   const steer=t>=firstRush&&t<reverseRush?[1,0]:t>=reverseRush&&t<finalRush?[-1,0]:neutral;
   const {cam,shot}=r.step(steer,dt);cam.updateMatrixWorld();
   if(canopy.glimmers.visible&&glimmerFrame<0)glimmerFrame=t;
   if(canopy.diagram.visible){
    if(firstPlate<0)firstPlate=t;
    assert.equal(duel.gale.thrown,true,'only the genuine flown scroll can draw the plate');
    if(t+dt<firstRush)assert.equal(shot.shot,'huanglong-duel-falling-diagram');
    if(shot.shot==='huanglong-duel-falling-diagram'){
     roofFrames++;
     for(let j=0;j<8;j++){
      const angle=j*Math.PI/4,corner=canopy.diagram.localToWorld(vec().set(Math.cos(angle),0,Math.sin(angle)));
      assert.ok(fits(cam,corner),'one or more drawn corners outside play-safe view '+[w,h,t,j].join('/'));
     }
    }
   }
   if(t>=canopyShown&&t<canopyImpact){
    const elev=canopy.diagram.position.y;if(didAppear)assert.ok(elev<=beforeDrop+1e-6);
    beforeDrop=elev;didAppear=true;
   }
   if(canopy.beam.visible){
    assert.ok(t>=canopyImpact-.18&&t<firstRush);
    const a=canopy.beam.localToWorld(vec().set(0,-.5,0)),b=canopy.beam.localToWorld(vec().set(0,.5,0));
    const mouth=duel.drake.head(vec());assert.ok(a.distanceTo(mouth)<1e-7);
    assert.equal(duel.drake.jaw.rotation.z>.20,true,'the living drake opens its jaw, not a floating laser');
    assert.ok(b.y>a.y&&b.y<=canopy.diagram.position.y);
    if(fits(cam,a)&&fits(cam,b))beamFits++;
    if(t>=canopyImpact){
     assert.ok(b.distanceTo(canopy.impact)<1e-7);
     const p0=canopy.diagram.worldToLocal(canopy.impact.clone());
     assert.ok(Math.abs(p0.x)+Math.abs(p0.z)<.92,'contact is in the chart, rather than outside');
     gap=Math.max(gap,Math.abs(p0.y));contacts++;
    }
   }
   if(t>=2.80-1e-7&&t<2.91-1e-7){
    assert.ok(Math.abs(canopy.diagram.position.y-58.82)<1e-6);
    heldRounds++;
   }
   if(canopy.flare.visible&&flashFrame<0){
    flashFrame=t;
    assert.ok(canopy.flare.position.distanceTo(canopy.impact)<1e-8);
    seenStrike=true;
   }
   if(t<firstRush){
    assert.equal(flow.hits,0);assert.equal(duel.proof.bound,false);
    assert.equal(q.eye(p,mist,true),false);
    assert.equal(r.oldF(),false);
   }
   if(duel.proof.bound){
    didOpen=true;deckAtClosure=canopy.diagram.position.y;
    assert.equal(canopy.beam.visible,false);
   }
   if(duel.proof.breach){
    if(!didTear)oracle.push(t);
    didTear=true;
   }
   if(duel.proof.clear){
    didClear=true;assert.equal(canopy.root.visible,false);
   }
  }
  assert.ok(glimmerFrame>=canopyGlimmer&&glimmerFrame<firstPlate&&firstPlate<flashFrame&&roofFrames>=8);
  assert.ok(contacts>=1&&gap<.04&&heldRounds>=1&&seenStrike&&beamFits>=3);
  assert.ok(didOpen&&didTear&&didClear&&deckAtClosure<58.82);
  assert.equal(flow.hits,2);assert.equal(flow.burstAt,7.66);
  const defenceBeforeTransition=flow.hits;
  assert.equal(p.health,baselineHealth);assert.deepEqual(p.position.toArray(),initial.toArray());
  assert.equal(r.oldF(),true);assert.deepEqual([q.stage,q.page],['draw',0]);
  r.step(neutral,dt);assert.equal(canopy.root.visible,false,'no canopy or beam in the residual scroll transition');
  ctx.diagnostic(JSON.stringify({roofFrames,beamFits,contacts,briefHoldFrames:heldRounds,firstBreach:oracle[0],hits:defenceBeforeTransition,ending:q.stage}));
 });
}
test('no rendering receipt from a fake elapsed or hidden cloud; reset and disposal release the objects',()=>{
 const root=new T.Group(),c=new mod.exports.HuanglongSealCanopy(root,false),at=vec().set(3,52,-30);
 let disposed=0;const clean=()=>disposed++;
 for(const m of [c.surface,c.ink,c.glimmers,c.beam,c.flare])m.geometry.addEventListener('dispose',clean);
 c.update(canopyImpact+.04,at,false,0,0);assert.equal(c.root.visible,false);
 c.update(NaN,at,true,0,0);assert.equal(c.root.visible,false);
 c.update(canopyImpact+.04,vec().set(NaN,0,0),true,0,0);
 assert.equal(c.root.visible,true);assert.equal(c.beam.visible,false);assert.equal(c.flare.visible,false);
 c.update(canopyImpact+.04,at,true,0,0);assert.equal(c.beam.visible,true);
 c.hide();assert.equal(c.root.visible,false);assert.equal(c.beam.visible,false);
 c.dispose();assert.equal(disposed,5);assert.equal(root.children.length,0);
});
test('no new input, save hook or choice of outcome',()=>{
 const trial=readFileSync('src/story/HuanglongTrial.ts','utf8');
 const deck=readFileSync('src/story/HuanglongSealCanopy.ts','utf8');
 assert.doesNotMatch(deck,/\b(?:sessionStorage|localStorage|indexedDB|addEventListener|setTimeout|fetch|document)\b/);
 assert.ok(trial.split('\n').some(l=>l.includes("if(keys.includes('KeyF'))")&&l.includes("else act()")));
 assert.ok(trial.includes("q.stage==='discern'&&q.page===1&&cast.sky?.duel)cast.sky.duel.sealAxis=input.axes()[0]"));
});

test('doing nothing after the existing F still permits the scripted escape and damaged-scroll scene',()=>{
 const r=game(390,810,true),dt=1/30;
 beginScroll(r,dt);
 let entered=false,broke=false;
 for(let i=0;i<Math.ceil(9/dt);i++){
  r.step(neutral,dt);
  entered ||= r.duel.proof.bound;
  broke ||= r.duel.proof.breach;
 }
 assert.ok(entered&&broke);assert.equal(r.duel.seal.flow.hits,0);
 assert.equal(r.duel.seal.flow.burstAt,7.28);
 assert.equal(r.oldF(),true);assert.deepEqual([r.q.stage,r.q.page],['draw',0]);
});
