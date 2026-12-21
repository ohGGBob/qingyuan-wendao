import test from 'node:test';
import assert from 'node:assert/strict';
import {load,check} from './moon742-support-probe.mjs';

const g=load(),a=390/810;
for(const side of [-1,1])test('743 portrait: pair reads at the fog edge, sword and original rescue inputs survive on flank '+side,()=>{
 const route=check(g,side,false,a,true);
 assert.equal(route.doubleCast,false);
 assert.deepEqual([route.earliest['han-catches-moon'],route.earliest['silver-misses'],route.earliest['moon-at-edge']],[32,74,95]);
 // These are the posed character head origins and BOTH physical endpoints of the held prop, not view targets.
 const anchor=new g.T.Vector3(),start=g.distantHan(g.site.bank,g.site.arrival,side);
 let count=0;
 for(const [i,grip,heel,tip,han,moon] of route.headAndSword.filter(([i])=>i>=93)){
  const q={stage:'lotusMoonEdge',elapsed:i/60,clock:100+i/60,page:0};
  for(const aspect of [.32,.39,a,.52,.65,.77,.88,1,1.33,16/9]){
   const cut=g.moonRescueView(q,aspect,false,start,g.site.arrival);
   const camera=new g.T.PerspectiveCamera(cut.fov,aspect,.045,400);
   camera.position.copy(cut.eye);camera.lookAt(cut.focus);camera.updateMatrixWorld();
   const proj=p=>anchor.fromArray(p).project(camera).clone();
   for(const p of [grip,heel,tip,han,moon]){const n=proj(p);assert.ok(Math.abs(n.x)<.93&&Math.abs(n.y)<.84&&Math.abs(n.z)<1,'physical subject clipped at '+aspect+' '+i);}
   if(aspect===a){
    const n=proj(han),m=proj(moon),motion=g.moonRescueMotion(q,start,g.site.arrival);
    // Discernible at native 390x810, without forcing same coordinates at other screen sizes.
    assert.ok((n.y-proj(motion.hero.toArray()).y)*405>111,'Han remains tiny');
    assert.ok((m.x-n.x)*195>29 && (m.x+1)*195<312,'second face on the border or overlapping');
    assert.ok(route.capture.find(x=>x.i===i).dorsumClear>=7,'lost the wrap at Silver Moon’s waist');
   }
   count++;
  }
 }
 assert.equal(count,30);
});
