import test from 'node:test';
import assert from 'node:assert/strict';
import {bundle} from './free-run-start-fixture.mjs';
import {onSlope,run} from './free-brake-handoff-fixture.mjs';
const model=bundle();
for(const fps of [60,30,20]){
 test('a reachable boot takes over from the slowing hips, '+fps+' fps',()=>{
  const cases=onSlope.filter(x=>x.fps===fps);
  assert.ok(cases.length);
  for(const o of cases){
   const r=run(model,o),s=r.sim;
   assert.ok(s.hover<.035,JSON.stringify({o,hover:s.hover}));
   assert.ok(s.settle>.18&&s.settle<.34,JSON.stringify({o,pair:s.settle}));
   assert.ok(s.first>.07&&s.first<.15,'the alternate boot takes load only after a valid reach');
   assert.ok(s.glide<.016&&r.presented.glide<.030,'no unowned sole dragged along the stop');
   assert.ok(s.depth>=-.003,'actual instep/sole may not go through the terrain');
   assert.ok(s.stablePin<.00155,'locked ankles do not move in world space');
   assert.ok(r.postSounds.length===1&&r.postSounds[0][2]<.021,'only the real first catch produces one sound');
  }
 });
}
