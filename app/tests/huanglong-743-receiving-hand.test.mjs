import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const req=createRequire(import.meta.url),m={exports:{}};
const js=buildSync({stdin:{contents:'export * as T from "three"; export * from "./src/story/HuanglongLotusTrial"; export {site} from "./src/story/HuanglongPursuitPath";',resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'cjs',write:false});
new Function('module','require',js.outputFiles[0].text)(m,req);
const {T,HuanglongLotusTrial,site}=m.exports;
for(const [side,compact] of [[1,false],[-1,true]]){
 test('743 return lowers the empty casting hand out of the eyeline; steady palm still receives lamp; flank='+side,()=>{
  const trial=new HuanglongLotusTrial({root:new T.Group()},false,compact);
  try{
   trial.leAt.copy(site.arrival);trial.pursuit={leVisible:true,input:{flank:side}};
   const read=(stage,t)=>{
    trial.woman({stage,page:0,elapsed:t,clock:10+t});
    const eye=trial.le.head.localToWorld(new T.Vector3(0,.028,.09));
    return {eye,free:trial.leFingers.clone(),catching:trial.lePalm.clone()};
   };
   const starting=read('lotusScholarReturn',.15),finished=read('lotusScholarReturn',1.74),
   after=read('lotusScholarTrace',1.47),half=read('lotusScholarReturn',.72);
   assert.ok(starting.eye.y-starting.free.y<.11);
   assert.ok(Math.abs(after.eye.y-after.free.y)<.11);
   assert.ok(finished.eye.y-finished.free.y>.32);
   assert.ok(half.free.y<starting.free.y-.10&&half.free.y>finished.free.y+.05);
   assert.ok(finished.catching.distanceTo(finished.free)>.15);
  }finally{trial.pursuit=undefined;trial.dispose();}
 });
}
