import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bundle,sample} from './free-turn-return-fixture.mjs';
const game=bundle();

for(const [fps,maxSkim] of [[30,.43],[60,.30]]) {
 test('a free-heading armed about-face lifts the sweeping sole at '+fps+' Hz',()=>{
  const r=sample(game,{armed:true,route:'back',freeYaw:true,fps,cut:1.34});
  assert.ok(r.ground.slip<maxSkim,'previously the empty sole swept over 75 cm along the floor');
  assert.ok(r.ground.plantDrift<.0015&&r.ground.penetration>-.002);
  assert.ok(r.ground.hover<.10,'do not float the whole character through the turn');
  assert.deepEqual(r.contacts.map(q=>q[1]),[1,-1,1,-1]);
 });
}
