import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bundle,sample} from './free-turn-return-fixture.mjs';

const game=bundle();
test('a second boot really decelerates before its first hard diagonal landing',()=>{
 for(const terrain of ['flat','taiyue','ramp'])for(const fps of [60,20]){
  const r=sample(game,{terrain,fps,route:'backleft'});
  const label=terrain+' @ '+fps;
  assert.ok(r.ground.slip<.045,label+' the late recovering boot cannot skim the floor for a step');
  assert.ok(r.shown.slip<.05,label+' the rendered sample cadence also shows the clearance');
  assert.ok(r.ground.penetration>-.010,label+' the actual outsole remains clear');
  assert.ok(r.ground.plantDrift<.0015&&r.ground.plantSpin<.006,label+' never slide a bearing boot');
  assert.ok(r.contacts.length>=3);
  assert.deepEqual(r.contacts.slice(0,2).map(x=>x[1]),[-1,1],label+' keep real first left/right supports');
 }
});
test('near-miss cases still land on the terrain and use their existing gait owner',()=>{
 for(const opts of [
  {terrain:'flat',route:'straight'},{terrain:'taiyue',route:'right'},
  {terrain:'ramp',route:'backright'},{terrain:'flat',route:'back',fps:20},
  {terrain:'ramp',route:'stop',fps:30},{terrain:'flat',route:'left',fps:30,armed:true}
 ]){
  const r=sample(game,opts);
  assert.ok(r.contacts.length>0);
  assert.ok(r.ground.plantDrift<.0015&&r.ground.plantSpin<.006);
  assert.ok(r.ground.penetration>-.016);
 }
});

