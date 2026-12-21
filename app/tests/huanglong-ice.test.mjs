import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {Group,Vector3} from 'three';
import {buildSync} from 'esbuild';

const req=createRequire(import.meta.url);
const src=buildSync({
 stdin:{contents:'export * from "./src/story/HuanglongIceRules";export * from "./src/story/HuanglongSerpent";export * from "./src/story/HuanglongAffixRules";export * from "./src/story/HuanglongIceFx";',resolveDir:process.cwd(),loader:'ts'},
 bundle:true,format:'cjs',platform:'node',write:false
});
const m={exports:{}};
new Function('module','require',src.outputFiles[0].text)(m,req);
const {IceControl,iceAt,iceScene,iceFit,iceFeet,serpentBreak,HuanglongSerpent,HuanglongIceFx,AffixProgress,emptyAffix}=m.exports;
const at=(elapsed,stage='quell',page=1,offset=60)=>({stage,page,elapsed,clock:offset+elapsed});
const v=(...a)=>new Vector3(...a);

test('ice and optional input are strictly local to the second quell page',()=>{
 for(const [stage,page] of [['quell',0],['quell',2],['azure',1],['claw',1],['wisp',0],['ridge',0]]){
  const c=new IceControl(),q=at(8,stage,page);
  assert.equal(iceScene(q),false);
  c.sample(q,true);
  assert.equal(c.phase(q),'off');
  assert.equal(c.press(q),false);
  assert.equal(c.choice,'off');
 }
});

test('fresh real frost is needed; early, stale and duplicate Q do nothing',()=>{
 const c=new IceControl(),q=at(iceAt.ready+.08);
 assert.equal(c.press(at(3)),false);
 c.sample(q,false);assert.equal(c.press(q),false);
 c.sample(at(3),true);assert.equal(c.press(q),false);
 c.sample(at(iceAt.ready+.081),true);
 assert.equal(c.press(at(iceAt.ready+.1621)),false);
 const live=at(iceAt.ready+.171);
 c.sample(live,true);assert.equal(c.press(live),true);
 assert.equal(c.choice,'manual');
 assert.equal(c.press(live),false);
 assert.equal(c.phase(at(live.elapsed+iceAt.spent+.001)),'spent');
});

test('automatic follow-through waits for the same contact as the optional key',()=>{
 const c=new IceControl(),early=at(5.70);
 c.sample(early,true);
 assert.equal(c.ready(early),true);
 assert.equal(c.choice,'off');
 c.sample(at(iceAt.auto),false);assert.equal(c.choice,'off');
 const safe=at(iceAt.auto+.08);
 c.sample(safe,true);
 assert.equal(c.choice,'auto');assert.equal(c.ago(safe.elapsed),0);
 assert.equal(c.press(safe),false);
 c.sample(at(iceAt.auto+.16),true);assert.equal(c.choice,'auto');
 assert.ok(c.ago(iceAt.auto+.16)>.079);
});

test('chamber receipts cannot advance from mere time or the reveal alone',()=>{
 const a=new AffixProgress();a.begin();
 let clock=0;
 const mock=(stage,page,fields)=>{
  const q=at(stage==='quell'?8:3,stage,page,clock+=.1);
  a.read(q,{...emptyAffix(),...fields,closed:true,stage,page,clock:q.clock});
  return q;
 };
 const lead=[
  ['witness',0,'gathered'],['witness',1,'thought'],['witness',2,'raised'],['witness',2,'lowered'],
  ['witness',3,'regret'],['hiss',0,'heard'],['hiss',0,'glanced'],
  ['claw',0,'emerged'],['claw',0,'first'],['claw',0,'middle'],['claw',0,'last'],['claw',0,'stilled'],
  ['quell',0,'cast'],['quell',0,'touched'],['quell',0,'extinguished'],['quell',1,'unveiled'],
 ];
 for(const [id,page,field] of lead)mock(id,page,{[field]:true});
 assert.equal(a.finished(mock('quell',1,{quiet:true})),false);
 assert.equal(a.finished(mock('quell',1,{frosted:true})),false);
 assert.equal(a.finished(mock('quell',1,{bound:true})),false);
 assert.equal(a.finished(mock('quell',1,{quiet:true})),true);
});

test('on both asset profiles the same serpent reaches the breach, freezes and never reappears',()=>{
 for(const reduced of [false,true])for(const compact of [false,true]){
  const root=new Group(),npc=new HuanglongSerpent(root,reduced,compact),fx=new HuanglongIceFx(root,reduced,compact);
  const q=at(0),mouth=v(),nape=v(),before=v(),feet=v(),arm=v(-.39,25.67,13.41);
  npc.update(3,1,q.clock);
  assert.equal(npc.shapeVisible,true);
  npc.nape(before);
  const guess=npc.root.getObjectByName('雷止后 · 蛇瞳');
  for(const choice of [4.23,5.74]){
   for(let k=0;k<120;k++){
    const t=1.36+6.13*k/119,arc=t<choice?-2:t-choice;
    const {frost}=iceFit(t,arc);
    npc.update(3,1,q.clock+t);
    npc.clash(t,frost,arc>=.48);
    assert.equal(npc.root.getObjectByName('雷止后 · 蛇瞳'),guess);
    for(const [i,arm] of npc.limbs.entries()){
     const socket=arm.localToWorld(v(0,.137,1.16));
     const elbow=npc.torso.localToWorld(v(i?.56:-.56,1.49,.086));
     assert.ok(socket.distanceTo(elbow)<1e-9,'lunge detached a forearm at its socket');
    }
    npc.tongue(mouth);npc.nape(nape);iceFeet(t,nape,feet);
    assert.ok(feet.z<14.22&&feet.z>10.20&&Number.isFinite(feet.x+feet.y+feet.z));
    fx.update(t,arc,mouth,nape,nape,arm,frost);
    if(t>=2.72)assert.ok(nape.z<14.12&&nape.distanceTo(before)>2.65);
    if(t<=iceAt.rise)assert.equal(serpentBreak(t).gap,0);
    if(arc>=.48)assert.equal(npc.shapeVisible,false);
    if(arc>=.62&&arc<=.94)assert.equal(fx.wrapped,true);
    if(arc>=iceAt.spent)assert.equal(fx.captured,true);
   }
  }
  npc.dispose();fx.dispose();
  assert.ok(!root.children.length);
 }
});

test('the 734 breach is local and vanishes after the confrontation, not 733',()=>{
 assert.equal(serpentBreak(0).gap,0);
 assert.equal(serpentBreak(1.51).gap,0);
 assert.ok(serpentBreak(2.39).gap>=.93);
 assert.equal(serpentBreak(4.68).gap,0);
 assert.equal(serpentBreak(21).gap,0);
});
