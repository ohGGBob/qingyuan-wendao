import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
import {buildSync} from 'esbuild';

const req=createRequire(import.meta.url),scope={exports:{}};
const source='export {BlackDuelMotion,blackDuelLimits} from "./src/story/HuanglongBlackDuel";\n'+
 'export {lightningText} from "./src/story/HuanglongLightningText";';
new Function('module','require',buildSync({stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'},bundle:true,
 platform:'node',format:'cjs',write:false}).outputFiles[0].text)(scope,req);
const {BlackDuelMotion,blackDuelLimits,lightningText}=scope.exports;

function replay(step,initial,touch,fix,start=1.37,safeControl=false){
 const style=new BlackDuelMotion();
 const q={stage:'net',page:0,elapsed:0,clock:8};
 let x=0,firstRetry,high,whenReleased,hit,armed,seen=new Set();
 for(let i=0;i<Math.ceil(8/step);i++){
  const old=style.frame;let steer=0;
  if(old.attempt<2){steer=q.elapsed>=start?initial:0;}
  else if(old.phase==='warning'||old.phase==='lash'){
   const cue=style.firstRetry(q);
   if(!fix||safeControl){steer=initial;}
   else if(old.phase==='warning'){
    assert.ok(cue,'near-edge retry must have an inward hint');
    assert.equal(cue.side,-initial);
    steer=cue.release?0:cue.side;
    if(cue.release)whenReleased??={t:q.elapsed,x:old.lateral};
   }
  }
  q.elapsed+=step;q.clock+=step;
  const f=style.update(q,step,[steer,0]);
  const cue=style.firstRetry(q);
  const actions=[];
  lightningText(q,(...parts)=>actions.push(...parts),f,touch,{live:false,holding:!!steer,retry:cue});
  if(f.attempt<=1){
   assert.equal(cue,undefined,'first warning/first actual hit wording unchanged');
   assert.notEqual(actions[2],'松手稳住');
  }
  if(f.attempt===2&&f.phase==='warning'){
   if(safeControl){
    assert.equal(cue,undefined);
    assert.match(actions[1],touch?/推左侧摇杆横移/:/按 A 或 D/);
   }else if(!firstRetry){
    assert.ok(cue&&!cue.release);
    firstRetry={line:f.danger,sameSideGap:blackDuelLimits.width-Math.abs(f.danger),label:actions[2],copy:actions[1],t:q.elapsed};
    assert.equal(cue.side,-initial);
    const d=initial<0?'右':'左';
    assert.match(firstRetry.copy,touch?new RegExp('摇杆向'+d+'推'):new RegExp('按 '+(initial<0?'D':'A')+' 向'+d));
    assert.equal(firstRetry.label,'向'+d+'横移');
    assert.equal(style.firstRetry({...q,clock:q.clock+.082}),undefined,'stale clocks cannot publish a direction');
    assert.equal(style.firstRetry({...q,elapsed:q.elapsed-.002}),undefined,'future frame rejected');
    assert.equal(style.firstRetry({...q,page:1}),undefined);
    assert.equal(style.firstRetry({...q,stage:'surge'}),undefined);
   }
   if(cue?.release){
    assert.match(actions[1],touch?/松开摇杆/:/松开方向键/);
    assert.equal(actions[2],'松手稳住');
   }
   x=Math.max(x,Math.abs(f.lateral));
  }
  seen.add(f.phase);
  if(f.attempt===2&&f.phase==='recover'){hit={t:q.elapsed,x:f.lateral};break;}
  if(f.attempt===2&&f.guarded){armed={t:q.elapsed,x:f.lateral};break;}
 }
 return {firstRetry,whenReleased,hit,armed,outwardMaximum:x,seen};
}

for(const [step,start,touch] of [[1/60,1.37,false],[1/30,1.37,true],[.08,1.36,true]]){
 for(const side of [-1,1])test(`${step}s near-edge retry in ${side<0?'left':'right'}${touch?' (touch cues)':''}`,()=>{
  const stuck=replay(step,side,touch,false,start),followed=replay(step,side,touch,true,start);
  assert.deepEqual(stuck.firstRetry,followed.firstRetry,'direction selection is read only');
  assert.ok(stuck.hit&&!stuck.armed&&stuck.outwardMaximum>blackDuelLimits.width-.0001);
  assert.ok(followed.armed&&!followed.hit&&followed.whenReleased);
  assert.ok(followed.firstRetry.sameSideGap<.76,JSON.stringify(followed.firstRetry));
  assert.ok(followed.seen.has('settling')&&followed.seen.has('ready'));
 });
}
for(const side of [-1,1])test(`valid outward escape stays available in ${side<0?'left':'right'}`,()=>{
 const r=replay(1/60,side,side<0,false,1.50,true);
 assert.equal(r.firstRetry,undefined);
 assert.equal(r.hit,undefined);
 assert.ok(r.outwardMaximum>blackDuelLimits.width-.0001&&r.armed);
});
