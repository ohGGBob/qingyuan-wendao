import test from 'node:test';
import assert from 'node:assert/strict';
import {load,check} from './moon742-support-probe.mjs';
const game=load();
for(const side of [1,-1])for(const reduce of [false,true]){
 test('742 native left palm bears against the garment without driving a gate, flank='+side+' reduced/portrait='+reduce,()=>{
  const run=check(game,side,reduce);
  assert.equal(run.doubleCast,false);
  assert.ok(run.preReady>=213,'even a centred/released cursor must wait past the rescue word');
  assert.deepEqual(Object.keys(run.earliest),['ma-warns','silver-net-cut','moon-drops','basket-intercepted','han-catches-moon','silver-misses','moon-at-edge']);
  assert.equal(run.earliest['han-catches-moon'],32,'not an early grab or pre-input reward');
  assert.equal(run.earliest['silver-misses'],74);
  assert.equal(run.earliest['moon-at-edge'],95);
  assert.equal(run.capture.length,8);
  for(const shot of run.capture){
   assert.ok(shot.mm>.35&&shot.mm<1,'actual left palm skin, not the back of the hand or a helper, meets the cloth');
   assert.ok(shot.backOut>35&&shot.backOut<48,'visible back is outside the same fabric');
   // The camera deliberately leaves the actors at 1.01s to show the
   // silver hand miss. Don't treat the first visible re-entry frame of
   // that cut as if it were the portrait shot.
   const action=shot.shot==='huanglong-moon-rescue-hold'||shot.shot==='huanglong-moon-fog-edge';
   assert.ok(shot.dorsumClear>=(action?7:2),'true unoccluded hand-back samples in the action shot, and through the miss cut');
   assert.ok(shot.belowFace>(action?.03:.012),'entire left hand stays below both unaltered head origins, including the tall screen');
   assert.ok(shot.dot>.96,'the exposed palm faces the waistband rather than grazing it sideways');
   for(const region of Object.values(shot.contacts)){
    assert.ok(region.count>0,'sampled vertices from palm + thumb + fingers');
    assert.equal(region.inside,0);assert.ok(region.min>=0,'no vertex penetrates these visible waist bands');
   }
  }
  const [unloaded,onset]=run.approach;
  const distance=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i]));
  assert.ok(distance(unloaded.e,onset.e)<.008,'first loaded frame does not pop the elbow');
  for(const s of run.approach)if(s.contacts)for(const band of Object.values(s.contacts))if(band.count)assert.ok(band.min>=0,'no belt penetration anywhere during the 60Hz reach');
  for(let i=1;i<run.approach.length&&run.approach[i].i<=32;i++)assert.ok(run.approach[i].mm<=run.approach[i-1].mm,'no retreat on the way to first contact');
 });
}
