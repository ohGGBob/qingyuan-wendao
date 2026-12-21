import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
const m={exports:{}},src=buildSync({stdin:{contents:'export * from "./src/story/HuanglongHall746";export * from "./src/story/HuanglongWarChart745";',resolveDir:process.cwd()},bundle:true,write:false,format:'cjs',platform:'node'});
new Function('module','require',src.outputFiles[0].text)(m,createRequire(import.meta.url));
const {HuanglongHall746:Hall,WarChart745:Chart,hallExcerpt}=m.exports;
test('three admitted replies in original order; rumors can be checked but never spoken',()=>{
 const q=new Hall();
 assert.equal(q.count,0);assert.equal(q.complete,false);
 assert.equal(q.answer(0),false);assert.equal(q.replies.length,0);assert.match(q.feedback,/传|堂上/);
 assert.equal(q.answer(1),true);assert.equal(q.feedback,'');assert.match(q.replies[0],/未接/);
 assert.equal(q.answer(1),false);assert.equal(q.count,1);assert.match(q.feedback,/不能凭/);
 assert.equal(q.answer(0),true);assert.match(q.replies[1],/进阶元婴不久/);
 assert.equal(q.answer(0),false);assert.equal(q.count,2);assert.match(q.feedback,/没有确认/);
 assert.equal(q.answer(1),true);assert.equal(q.complete,true);assert.match(q.replies[2],/可能/);
 assert.equal(q.answer(1),false);assert.equal(q.count,3);
});
test('later novel excerpt is deliberately independent of pursuit, rewinds and invalid inputs',()=>{
 const q=new Hall(),w=new Chart();
 assert.match(hallExcerpt,/95801324302710920$/);
 for(const i of [-1,2,1.5,NaN,undefined]){
  assert.equal(q.answer(i),false);assert.equal(q.count,0);
 }
 [0,1,2].forEach(i=>w.select(i));
 [1,0,1].forEach(i=>q.answer(i));
 q.reset();
 assert.equal(q.complete,false);assert.deepEqual(q.replies,[]);assert.equal(w.placed,3);
 assert.equal(new Hall().count,0);
});

test('room reactions happen after, not before, Lu Luo confirms the recent advancement',()=>{
 const q=new Hall();
 assert.equal(q.roomBeat,undefined); q.answer(1); q.answer(1);
 assert.equal(q.roomBeat,undefined); q.answer(0);
 const beat=q.roomBeat;assert.match(beat.cue,/鸾鸣门/);assert.match(beat.memory,/盼/);
 assert.equal(q.current.speaker,'鸾鸣门长老');
 q.answer(0);assert.equal(q.roomBeat,beat);assert.equal(q.count,2);
 q.answer(1);assert.equal(q.roomBeat,beat);assert.equal(q.complete,true);
 q.reset();assert.equal(q.roomBeat,undefined);assert.equal(q.count,0);
});
