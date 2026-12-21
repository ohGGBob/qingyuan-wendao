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
 'export * from "./src/story/HuanglongSealFlow";',
 'export * from "./src/story/HuanglongSealReply";'
 ].join(''),resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false});
new Function('module','require',bundle.outputFiles[0].text)(mod,req);
const {T,HuanglongDuel,SummitStory,makeSupportingRole,canopyGlimmer,canopyShown,canopyImpact,firstRush,reverseRush,finalRush,HuanglongSealCanopy,HuanglongSealReply,kuVolleyAt,maFeedCutEnd}=mod.exports;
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

for(const [w,h,reduced,dt,assist] of [
 [1280,720,false,1/60,true],[390,810,false,1/30,true],[320,568,true,1/13,true],
 [740,360,false,1/45,false],[360,800,true,1/60,false]
]){
 test('two real palms fan out fireballs; no roof recoil; only then Ma sits and feeds: '+[w,h,reduced,dt,assist].join('/'),ctx=>{
  const r=game(w,h,reduced),{q,p,mist,duel,ma}=r;
  beginScroll(r,dt);
  const baselineRoot=new T.Group(),baseline=new HuanglongSealCanopy(baselineRoot,reduced);
  const {canopy,flow}=duel.seal,reply=duel.sealReply,initialPos=p.position.clone(),initialHealth=p.health;
  const mx=new T.Matrix4(),a=vec(),b=vec(),k=vec();
  const hands=[vec(),vec()];
  let nFlight=0,nContact=0,nSeated=0,overshoot=0,maxN=0,lastFlight=-1,firstFlash=-1,firstFeed=-1,firstBreach=-1,flowPartner=false;
  let frameBefore=0,firstFlight=-1,beginCut=0,drawCut=0,shownMa=0,legsForward=false,realClosure=false;
  let maxSpread=0;
  for(let i=0;i<Math.ceil(9.3/dt);i++){
   const t=q.elapsed;
   const axes=assist&&t>=firstRush&&t<reverseRush?[1,0]:assist&&t>=reverseRush&&t<finalRush?[-1,0]:neutral;
   const {cam,shot}=r.step(axes,dt);cam.updateMatrixWorld();
   if(t>kuVolleyAt-.10&&t<kuVolleyAt){
    frameBefore=t;
    for(let j=0;j<2;j++)hands[j].copy(reply.current[j]);
   }
   if(canopy.diagram.visible){
    baseline.update(t,duel.mouth,duel.gale.thrown,T.MathUtils.smootherstep(flow.sinceBurst,0,1),flow.recoil);
    assert.deepEqual(canopy.diagram.position.toArray(),baseline.diagram.position.toArray(),'fireballs cannot shake or stop the actual diagram');
    assert.deepEqual(canopy.diagram.quaternion.toArray(),baseline.diagram.quaternion.toArray());
   }
   if(reply.spheres.visible){
    assert.ok(t>=kuVolleyAt&&t<firstRush);
    assert.equal(canopy.beam.visible,false,'first big red breath is over before Ku throws a fan from both palms');
    maxN=Math.max(maxN,reply.spheres.count);
    if(firstFlight<0){
     firstFlight=t;
     assert.ok(frameBefore>kuVolleyAt-.10);
     assert.ok(reply.origin[0].distanceToSquared(reply.origin[1])>.006);
     for(let j=0;j<2;j++){
      const ref=r.ku.arms[j].hand.mesh.localToWorld(vec().set(0,-.026,.010));
      assert.ok(ref.distanceTo(reply.current[j])<1e-7);
      const expected=hands[j].lerp(reply.current[j],(kuVolleyAt-frameBefore)/(t-frameBefore));
      assert.ok(expected.distanceTo(reply.origin[j])<1e-7);
      assert.ok(reply.origin[j].distanceTo(duel.mouth)>.12,'the projectiles originate at different palms, not the drake mouth');
     }
    }
    for(let j=0;j<reply.spheres.count;j++){
     reply.spheres.getMatrixAt(j,mx);
     a.setFromMatrixPosition(mx);if(fits(cam,a))nFlight++;
     assert.ok(a.y<=canopy.diagram.position.y+.01,'warm arcs stay underneath the octagon');
    }
    lastFlight=t;
   }
   if(reply.spots.visible){
    if(firstFlash<0)firstFlash=t;
    const low=100;
    let lowX=low,highX=-low;
    for(let j=0;j<reply.spots.count;j++){
     reply.spots.getMatrixAt(j,mx);
     a.setFromMatrixPosition(mx);
     lowX=Math.min(lowX,a.x);highX=Math.max(highX,a.x);
     b.copy(a);canopy.diagram.worldToLocal(b);
     overshoot=Math.max(overshoot,Math.abs(b.y+.034));
     assert.ok(Math.hypot(b.x,b.z)<=.837,'each hit is at the real chart underside, inside the polygon');
     if(fits(cam,a))nContact++;
    }
    maxSpread=Math.max(maxSpread,highX-lowX);
   }
   if(t<firstRush){assert.equal(duel.proof.bound,false);assert.equal(reply.seat,0);assert.equal(flow.hits,0)}
   realClosure ||= duel.proof.bound;
   if(reply.feed>0){
    if(firstFeed<0)firstFeed=t;
    assert.ok(realClosure&&canopy.diagram.visible&&reply.motes.visible);
    assert.ok(canopy.surface.material.opacity>=baseline.surface.material.opacity);
    flowPartner ||= canopy.surface.material.opacity>baseline.surface.material.opacity+.02;
    a.copy(reply.linked);canopy.diagram.worldToLocal(a);
    assert.ok(a.distanceTo(b.set(-.61,-.032,.09))<1e-7);
   }
   if(reply.seat>.91){
    nSeated++;
    for(let j=0;j<2;j++){
     const leg=ma.legs[j];
     const ankle=ma.hips.worldToLocal(leg.ankle.getWorldPosition(a));
     const knee=ma.hips.worldToLocal(leg.knee.getWorldPosition(b));
     legsForward ||= knee.z>.19;
     assert.ok(ankle.x*leg.side<-.08&&ankle.z>.28,'seat visibly folds and crosses actual ankles');
    }
   }
   if(shot.shot==='huanglong-duel-elder-sustain'){
    beginCut++;assert.ok(t+dt<maFeedCutEnd+.001);
    if(reply.feed>.04){
     assert.ok(fits(cam,ma.head.getWorldPosition(a))&&fits(cam,reply.clasp),'elder head and sealing hands remain in camera');
     assert.ok(ma.legs.every(l=>fits(cam,l.knee.getWorldPosition(b))&&fits(cam,l.ankle.getWorldPosition(k))),'folded legs fit this same composition');
     shownMa++;
    }
   }else if(t>=maFeedCutEnd&&t<reverseRush)drawCut++;
   if(duel.proof.breach&&firstBreach<0)firstBreach=t;
  }
  assert.ok(firstFlight>=kuVolleyAt&&firstFlash>=firstFlight&&lastFlight<firstRush&&firstFeed>=firstRush&&firstFeed<firstBreach);
  assert.ok(nFlight>18&&nContact>12&&maxN>12&&overshoot<4e-6&&maxSpread>3.0,JSON.stringify({nFlight,nContact,maxN,overshoot,maxSpread,firstFlight,firstFlash}));
  assert.ok(nSeated>=20&&legsForward&&shownMa>=2&&beginCut>=5&&drawCut>11&&flowPartner,JSON.stringify({nSeated,legsForward,shownMa,beginCut,drawCut,flowPartner}));
  assert.equal(reply.feed,0);assert.equal(reply.white.visible,false);
  const outcome=assist?2:0;assert.equal(flow.hits,outcome);
  const burst=assist?7.66:7.28;assert.equal(flow.burstAt,burst);
  assert.ok(firstBreach>=burst-.00001&&firstBreach<=burst+dt);
  assert.equal(p.health,initialHealth);assert.deepEqual(p.position.toArray(),initialPos.toArray());
  assert.equal(r.oldF(),true);assert.deepEqual([q.stage,q.page],['draw',0]);
  r.step(neutral,dt);assert.equal(reply.root.visible,false);
  ctx.diagnostic(JSON.stringify({flightsInView:nFlight,impactsInView:nContact,maxAtOnce:maxN,maxSpread:+maxSpread.toFixed(3),
    firstFlight:+firstFlight.toFixed(3),firstImpact:+firstFlash.toFixed(3),firstFeed:+firstFeed.toFixed(3),framesOfSeatedMa:shownMa,burst,remaining:'draw:0'}));
 });
}
test('the clock and a bad ordering cannot conjure the fireballs or make Ma feed a missing diagram',()=>{
 const r=game(1280,720,false),root=new T.Group(),reply=new HuanglongSealReply(root,false,false),diagram=new HuanglongSealCanopy(root,false);
 diagram.update(kuVolleyAt+.065,vec().set(5,52,-30),true,0,0);
 reply.volley(kuVolleyAt+.063,r.ku,diagram.diagram,true);
 assert.equal(reply.spheres.visible,false,'an isolated late clock tick has no living palm release');
 reply.volley(kuVolleyAt-.066,r.ku,diagram.diagram,false);
 reply.volley(kuVolleyAt+.018,r.ku,diagram.diagram,false);
 assert.equal(reply.spheres.visible,false);
 reply.supply(firstRush+.4,r.ma,false,diagram,-3);assert.equal(reply.feed,0);
 diagram.hide();reply.supply(firstRush+.4,r.ma,true,diagram,-3);assert.equal(reply.feed,0);
 reply.dispose();assert.equal(root.children.length,1);assert.equal(root.children[0],diagram.root);
});
test('source remains a presentation layer: no inputs, player resources, navigation or route mutations in these props',()=>{
 const reply=readFileSync('src/story/HuanglongSealReply.ts','utf8');
 const duel=readFileSync('src/story/HuanglongDuel.ts','utf8');
 const base=readFileSync('src/story/HuanglongSealFlow.ts','utf8');
 assert.doesNotMatch(reply,/\b(?:localStorage|sessionStorage|indexedDB|document|fetch|dispatchEvent|requestAnimationFrame)\b/);
 assert.match(base,/openSeal=2\.32,firstRush=3\.26,reverseRush=5\.10,finalRush=6\.94/);
 assert.ok(duel.includes('this.sealReply.supply(toss,elder,proof.bound,this.seal.canopy,flow.sinceBurst)'));
});
