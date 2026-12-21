import test from 'node:test';
import assert from 'node:assert/strict';
import {bundle,drive,launchCases} from './free-run-start-fixture.mjs';
const game=bundle();

for(const time of [60,30,24,20]){
 test('first free-run catch on the real outsole at '+time+' fps',()=>{
  const cases=launchCases.filter(c=>c.fps===time);
  assert.ok(cases.length);
  for(const c of cases){
   const r=drive(game,c);
   assert.ok(r.skid<.009,JSON.stringify({c,skid:r.skid}));
   assert.ok(r.withLiftOff<.032,'even counting a genuine push-off, the shoe is not pulled along the paving');
   assert.ok(r.presentedSkid<.012,'visible frames do not turn the reach into a slide');
   assert.ok(r.catchAt>.158&&r.catchAt<.209,'the first step takes load without an extra stride in the air');
   assert.ok(r.contactSpeed<.65,'the heel is decelerating before its world lock');
   assert.ok(r.minFloor>=-.003,'mesh sole may not go through paving');
   assert.ok(r.plantedSlip<.0015&&r.plantedSpin<.008,'all planted soles keep their original world anchors until real release');
   assert.deepEqual(r.firstFootfalls.map(p=>p[1]),[-1,1],'only the original two legitimate falls in the first pair');
   assert.ok(r.footfalls>=4,'later contact rhythm stays live');
  }
 });
}
